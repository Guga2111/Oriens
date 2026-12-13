import { Fragment, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router';
import { Check, ChevronRight, Dices, RefreshCw, RotateCcw, Search, Timer, TriangleAlert, X } from 'lucide-react';
import { ConsumptionStatusIcon } from '@/components/entertainment/EntryStatus';
import { MediaCover } from '@/components/entertainment/MediaCover';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDrawPick, useLibrarySize, usePickPool } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { MEDIA_TYPE_LABEL, entryPath, entryStatusLabel } from '@/lib/entertainment';
import {
  activePickFilterCount, defaultPickFilters, morePickFilterCount, pickApiParams, pickFitLabel, remembered, type PickFilters,
} from '@/lib/entertainment-pick';
import { cn } from '@/lib/utils';
import type { LibraryItem, PickResult } from '@/types/entertainment';
import { PickFilterPanel } from './PickFilters';

/** How long the reel spins before the drawn item shows. */
const SPIN_MS = 2100;
const REEL_ROWS = 21;
const ROW_REM = 4;

const itemsLabel = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;
const reducedMotion = () => typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The reel: random eligible covers without the same one twice in a row, then the drawn item between two others, so it
 * stops in the middle row.
 */
function reelOf(drawn: LibraryItem, others: LibraryItem[]) {
  const pool = others.length ? others : [drawn];
  const rows: LibraryItem[] = [];
  const any = () => {
    let next = pool[Math.floor(Math.random() * pool.length)];
    for (let guard = 0; pool.length > 1 && next.id === rows[rows.length - 1]?.id && guard < 20; guard++) next = pool[Math.floor(Math.random() * pool.length)];
    return next;
  };
  for (let i = 0; i < REEL_ROWS; i++) rows.push(any());
  rows.push(any(), drawn, any());
  return rows;
}

type Draw = { phase: 'spin' | 'found'; result: PickResult & { entry: NonNullable<PickResult['entry']> }; reel: LibraryItem[]; reveal: boolean };

/**
 * Escolher o que consumir: the HeaderActions button of Resumo and Minha lista and its dialog. The filters and the entries
 * drawn in the session stay while the page is open; each draw avoids the last 20 drawn.
 */
export function PickButton() {
  const today = useProductToday();
  const yearMax = Number(today.slice(0, 4)) + 1;
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<PickFilters>(() => defaultPickFilters(yearMax));
  const [drawn, setDrawn] = useState<number[]>([]);
  const [genresAll, setGenresAll] = useState(false);
  const [moreOpen, setMoreOpen] = useState<boolean | null>(null);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" aria-label="Escolher o que consumir">
          <Dices aria-hidden /><span className="max-md:hidden">Escolher o que consumir</span>
        </Button>
      </DialogTrigger>
      {open && (
        <PickDialogContent filters={filters} yearMax={yearMax} drawn={drawn} genresAll={genresAll}
          moreOpen={moreOpen ?? morePickFilterCount(filters, yearMax) > 0}
          onFilters={setFilters} onDrawn={setDrawn} onGenresAll={setGenresAll} onMoreOpen={setMoreOpen} onClose={() => setOpen(false)} />
      )}
    </Dialog>
  );
}

function PickDialogContent({ filters, yearMax, drawn, genresAll, moreOpen, onFilters, onDrawn, onGenresAll, onMoreOpen, onClose }: {
  filters: PickFilters; yearMax: number; drawn: number[]; genresAll: boolean; moreOpen: boolean;
  onFilters: (filters: PickFilters) => void; onDrawn: (drawn: number[]) => void; onGenresAll: (all: boolean) => void;
  onMoreOpen: (open: boolean) => void; onClose: () => void;
}) {
  const navigate = useNavigate();
  const params = pickApiParams(filters, yearMax);
  const noStatus = filters.statuses.length === 0;
  const pool = usePickPool(params, !noStatus);
  const size = useLibrarySize();
  const drawPick = useDrawPick();
  const [draw, setDraw] = useState<Draw | null>(null);
  const stage = useRef<HTMLElement>(null);
  const accept = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const filtersRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (draw?.phase === 'found') {
      // On a phone the stage scrolls with the filters: bring the result back before focusing Aceitar.
      stage.current?.parentElement?.scrollTo?.({ top: 0 });
      accept.current?.focus({ preventScroll: true });
    }
    else if (draw?.phase === 'spin') stage.current?.focus();
  }, [draw?.phase]);

  const eligible = noStatus ? 0 : pool.data?.eligible ?? 0;
  const spinning = draw?.phase === 'spin' || drawPick.isPending;
  // The filters stay visible but out of reach while the reel spins (React's types here lack the inert prop).
  useEffect(() => { filtersRef.current?.toggleAttribute('inert', spinning); }, [spinning]);
  const change = (patch: Partial<PickFilters>) => {
    if (spinning) return;
    setDraw(null);
    onFilters({ ...filters, ...patch });
  };
  const clear = () => change(defaultPickFilters(yearMax));

  const start = () => {
    if (spinning || !eligible) return;
    setDraw(null);
    // Per-call mutation callbacks belong to this mounted dialog.
    drawPick.mutate({ params, exclude: drawn }, {
      onSuccess: result => {
        const entry = result.entry;
        if (!entry) { void pool.refetch(); return; }
        const found = { ...result, entry };
        const reveal = () => {
          setDraw({ phase: 'found', result: found, reel: [], reveal: true });
          onDrawn(remembered(drawn, entry.id));
        };
        if (reducedMotion()) { reveal(); return; }
        setDraw({ phase: 'spin', result: found, reel: reelOf(entry.item, result.reel), reveal: false });
        timer.current = window.setTimeout(reveal, SPIN_MS);
      },
      onError: () => toast('Não foi possível sortear agora. Tente de novo em instantes.'),
    });
  };

  const acceptPick = (entry: NonNullable<PickResult['entry']>) => {
    toast(`Bom proveito com ${entry.item.title}`);
    onClose();
    navigate(entryPath(entry));
  };

  const body = draw
    ? (draw.phase === 'spin' ? <StageSpin reel={draw.reel} eligible={draw.result.eligible} /> : <StageFound draw={draw} onLeave={onClose} />)
    : <StageIdleOrEmpty filters={filters} loading={drawPick.isPending || (!noStatus && pool.isPending)} failed={!noStatus && pool.isError && !pool.data}
        emptyLibrary={size.data === 0} eligible={eligible} preview={pool.data?.preview ?? []} onRetry={() => void pool.refetch()}
        onClose={onClose} onChange={change} onClear={clear} />;

  return (
    // Opening focuses the stage, not the close button, so a first Esc closes the dialog instead of its tooltip.
    <DialogContent showClose={false} onOpenAutoFocus={event => { event.preventDefault(); stage.current?.focus(); }}
      className="pick-dialog flex max-h-[min(calc(100%-3rem),44rem)] w-[calc(100%-3rem)] max-w-[54rem] flex-col gap-0 overflow-hidden rounded-[calc(var(--radius)+4px)] p-0 sm:rounded-[calc(var(--radius)+4px)]">
      <div className="flex items-start justify-between gap-4 border-b px-5 pb-4 pt-5">
        <div>
          <DialogTitle className="text-lg font-semibold leading-7 tracking-normal">Escolher o que consumir</DialogTitle>
          <DialogDescription className="mt-1">Sorteia um item da sua lista entre os que passam nos filtros.</DialogDescription>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Fechar"><X aria-hidden /></Button>
            </DialogClose>
          </TooltipTrigger>
          <TooltipContent>Fechar</TooltipContent>
        </Tooltip>
      </div>
      <div className="pick-grid grid min-h-0 flex-1 grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <section ref={stage} tabIndex={-1} aria-label="Resultado do sorteio" data-phase={draw?.phase ?? 'idle'}
          className="pick-stage relative my-5 ml-5 flex min-h-[22rem] flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border px-5 py-6 text-center outline-none">
          {body}
        </section>
        <div ref={filtersRef} className="pick-filters flex min-h-0 flex-col gap-6 overflow-y-auto p-5">
          <PickFilterPanel filters={filters} pool={pool.data} yearMax={yearMax} genresAll={genresAll} moreOpen={moreOpen}
            onChange={change} onGenresAll={onGenresAll} onMoreOpen={onMoreOpen} />
        </div>
      </div>
      <PickFooter found={draw?.phase === 'found'} spinning={spinning} eligible={eligible} accept={accept}
        canClear={activePickFilterCount(filters, yearMax) > 0} onDraw={start} onClear={clear}
        onAccept={() => { if (draw) acceptPick(draw.result.entry); }} />
    </DialogContent>
  );
}

/** Found: draw again or accept. Before: clear the filters and draw. */
function PickFooter({ found, spinning, eligible, accept, canClear, onDraw, onClear, onAccept }: {
  found: boolean; spinning: boolean; eligible: number; accept: RefObject<HTMLButtonElement | null>; canClear: boolean;
  onDraw: () => void; onClear: () => void; onAccept: () => void;
}) {
  return (
    <div className="pick-foot flex items-center gap-2 border-t px-5 py-3.5">
      {found ? (
        <>
          <span className="pick-spacer flex-1" />
          <Button type="button" variant="outline" onClick={onDraw}><Dices aria-hidden />Sortear de novo</Button>
          <Button ref={accept} type="button" onClick={onAccept}><Check aria-hidden />Aceitar</Button>
        </>
      ) : (
        <>
          {canClear && <Button type="button" variant="ghost" size="sm" disabled={spinning} onClick={onClear}>Limpar filtros</Button>}
          <span className="pick-spacer flex-1" />
          <Button type="button" disabled={spinning || !eligible} onClick={onDraw}>
            <Dices aria-hidden className={cn(spinning && 'pick-shake')} />{spinning ? 'Sorteando…' : 'Sortear'}
          </Button>
        </>
      )}
    </div>
  );
}

/** Before a draw: loading, an error, the empty library, nothing eligible or the fan of what is in the draw. */
function StageIdleOrEmpty({ filters, loading, failed, emptyLibrary, eligible, preview, onRetry, onClose, onChange, onClear }: {
  filters: PickFilters; loading: boolean; failed: boolean; emptyLibrary: boolean; eligible: number; preview: LibraryItem[];
  onRetry: () => void; onClose: () => void; onChange: (patch: Partial<PickFilters>) => void; onClear: () => void;
}) {
  if (loading) return <StageLoading />;
  if (failed) return (
    <div role="alert" className="flex max-w-[17rem] flex-col items-center gap-2">
      <TriangleAlert aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold">Não foi possível carregar o sorteio</p>
      <p className="text-xs text-muted-foreground">Sua lista está salva. Tente de novo em instantes.</p>
      <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onRetry}><RefreshCw aria-hidden />Tentar de novo</Button>
    </div>
  );
  if (emptyLibrary) return (
    <div role="status" className="flex max-w-[17rem] flex-col items-center gap-2">
      <Dices aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold">Sua lista ainda está vazia</p>
      <p className="text-xs text-muted-foreground">Adicione filmes, séries, animes, jogos ou livros pela busca para sortear entre eles.</p>
      <Button asChild variant="outline" size="sm" className="mt-2">
        <Link to="/entertainment/search" onClick={onClose}><Search aria-hidden />Buscar títulos</Link>
      </Button>
    </div>
  );
  if (!eligible) return (
    <div role="status" className="flex max-w-[17rem] flex-col items-center gap-2">
      <Dices aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold">Nenhum item passa nestes filtros</p>
      <p className="text-xs text-muted-foreground">
        {filters.durationOn && filters.types.length > 0 && filters.types.every(t => t === 'GAME' || t === 'BOOK')
          ? 'Jogos e livros não têm duração estimada, então o limite de duração tira todos.'
          : 'O número em cada chip mostra quantos itens aquela opção traz sozinha.'}
      </p>
      {filters.durationOn
        ? <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => onChange({ durationOn: false })}><Timer aria-hidden />Desligar o limite de duração</Button>
        : <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onClear}>Limpar filtros</Button>}
    </div>
  );
  return <StageIdle preview={preview} eligible={eligible} />;
}

function StageLoading() {
  return (
    <div className="flex flex-col items-center gap-2">
      <span role="status" className="sr-only">Carregando o sorteio…</span>
      <div className="pick-fan relative mb-3 h-[9.5rem] w-36" aria-hidden>
        {[-1, 0, 1].map(i => (
          <Skeleton key={i} className="pick-fan-card aspect-[2/3]" style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <Skeleton aria-hidden className="h-5 w-40" />
      <Skeleton aria-hidden className="h-4 w-56" />
    </div>
  );
}

/** Idle: a fan of the first eligible covers and how many items are in the draw. */
function StageIdle({ preview, eligible }: { preview: LibraryItem[]; eligible: number }) {
  const fan = preview.slice(0, 3);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="pick-fan relative mb-3 h-[9.5rem] w-36" aria-hidden>
        {fan.map((item, i) => (
          <div key={item.id} className="pick-fan-card" style={{ '--i': i - (fan.length - 1) / 2 } as CSSProperties}>
            <MediaCover item={item} thumbnail />
          </div>
        ))}
      </div>
      <p className="text-base font-semibold" aria-live="polite">
        <span className="tabular-nums text-primary">{eligible}</span> {eligible === 1 ? 'item no sorteio' : 'itens no sorteio'}
      </p>
      <p className="text-xs text-muted-foreground">Sorteio uniforme, sem repetir os últimos sorteados.</p>
    </div>
  );
}

function StageSpin({ reel, eligible }: { reel: LibraryItem[]; eligible: number }) {
  return (
    <>
      <div className="pick-reel-window relative h-48 w-full overflow-hidden" aria-hidden>
        <div className="pick-reel" style={{ '--to': `${-(reel.length - 3) * ROW_REM}rem` } as CSSProperties}>
          {reel.map((item, i) => (
            <div key={i} className="flex h-16 items-center gap-3 px-3 text-left">
              <MediaCover item={item} thumbnail className="w-9" />
              <span className="truncate text-[0.9375rem] font-medium">{item.title}</span>
            </div>
          ))}
        </div>
      </div>
      <p role="status" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Dices aria-hidden className="pick-shake size-4" />Sorteando entre {itemsLabel(eligible)}…
      </p>
    </>
  );
}

/** The title letter by letter for the reveal; words never break, and the spaces between them still wrap. */
function TitleLetters({ title }: { title: string }) {
  let index = 0;
  return title.split(' ').map((word, w) => (
    <Fragment key={w}>
      {w > 0 && ' '}
      <span className="whitespace-nowrap">
        {[...word].map(ch => <span key={index} className="pick-char" style={{ '--i': index++ } as CSSProperties}>{ch}</span>)}
      </span>
    </Fragment>
  ));
}

/** Found: the cover pops, the title enters letter by letter and the details follow; the reveal plays once. */
function StageFound({ draw, onLeave }: { draw: Draw; onLeave: () => void }) {
  const { entry, minutes, episode, repeated, eligible } = draw.result;
  const TypeIcon = MEDIA_TYPE_ICON[entry.item.type];
  const state = entryStatusLabel(entry);
  return (
    <div className={cn('flex w-full flex-col items-center gap-4', draw.reveal && 'pick-reveal')}>
      <div className="pick-found-cover relative w-[8.5rem] overflow-hidden rounded-md">
        <MediaCover item={entry.item} thumbnail />
      </div>
      <div className="flex flex-col items-center gap-3">
        <h3 className="text-balance text-[1.375rem] font-bold leading-[1.2] tracking-[-0.02em]" aria-label={entry.item.title}>
          <span aria-hidden>
            <TitleLetters title={entry.item.title} />
          </span>
        </h3>
        <div className="pick-found-meta flex flex-col items-center gap-1.5">
          <ul className="flex flex-wrap justify-center gap-1.5">
            <li><Badge variant="chip" title="Tipo"><TypeIcon aria-hidden className="text-muted-foreground" />{MEDIA_TYPE_LABEL[entry.item.type].label}</Badge></li>
            <li><Badge variant="chip" title={`Estado: ${state}`}><ConsumptionStatusIcon status={entry.status} className="size-3" />{state}</Badge></li>
          </ul>
          <span className="text-xs text-muted-foreground">{pickFitLabel({ type: entry.item.type, minutes, episode })}</span>
          {repeated && (
            <span className="inline-flex items-center gap-1.5 text-xs"><RotateCcw aria-hidden className="size-3.5 text-muted-foreground" />Já tinha saído nesta sessão</span>
          )}
          <span className="text-xs text-muted-foreground">Sorteado entre {itemsLabel(eligible)}</span>
          <Button asChild variant="link" className="h-auto p-0 text-xs">
            <Link to={entryPath(entry)} onClick={onLeave}>Ver detalhe<ChevronRight aria-hidden /></Link>
          </Button>
        </div>
      </div>
      <p role="status" className="sr-only">Sorteado: {entry.item.title}</p>
    </div>
  );
}
