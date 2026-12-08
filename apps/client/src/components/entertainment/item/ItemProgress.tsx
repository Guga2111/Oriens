import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { BookOpen, Check, CircleCheck, Plus } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { entryProgress, formatMinutes } from '@/lib/entertainment';
import { longDate } from '@/lib/entertainment-item';
import type { ConsumptionRecord, LibraryEntry } from '@/types/entertainment';
import { PageDialog, SessionDialog } from '../EntryDialogs';
import { GameFinishDialog } from '../StatusMenu';

const PAGES_MAX = 100_000;

/** Sessions of the cycle, latest first. */
const sessions = (records: ConsumptionRecord[], type: ConsumptionRecord['type']) => records.filter(r => r.type === type)
  .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.id - a.id);

function SessionList({ children }: { children: ReactNode }) {
  return <ul className="rounded-lg border bg-card [&>li]:flex [&>li]:justify-between [&>li]:gap-4 [&>li]:border-b [&>li]:p-3 [&>li]:text-sm [&>li:last-child]:border-b-0">{children}</ul>;
}

/** Game: time played in the cycle and its sessions. Hours never become a percentage; finishing asks how. */
export function GameProgress({ entry, records }: { entry: LibraryEntry; records: ConsumptionRecord[] }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [dialog, setDialog] = useState<'session' | 'finish' | null>(null);
  const list = sessions(records, 'GAME_SESSION');
  return (
    <>
      <div className="mb-3 grid grid-cols-2 overflow-hidden rounded-lg border bg-card">
        {[['Jogadas no ciclo atual', formatMinutes(entry.progress.minutesPlayed ?? 0)], ['Sessões', String(list.length)]].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1 p-5 shadow-[1px_0_0_hsl(var(--border)),0_1px_0_hsl(var(--border))] max-md:p-4">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="text-2xl font-semibold tabular-nums">{value}</span>
          </div>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs text-muted-foreground">As horas nunca viram percentual. Ao concluir, escolha entre história principal e 100%.</p>
        {entry.status === 'IN_PROGRESS' && (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setDialog('finish')}><CircleCheck aria-hidden />Concluir jogo</Button>
        )}
        <Button type="button" size="sm" disabled={busy} onClick={() => setDialog('session')}><Plus aria-hidden />Registrar sessão</Button>
      </div>
      {list.length ? (
        <SessionList>
          {list.map(s => (
            <li key={s.id}>
              <span>{longDate(s.occurredOn)}</span>
              <span className="text-muted-foreground">{s.platform ?? ''}</span>
              <span className="tabular-nums">{formatMinutes(s.minutes)}</span>
            </li>
          ))}
        </SessionList>
      ) : <p className="text-sm text-muted-foreground">Nenhuma sessão registrada.</p>}
      {dialog === 'session' && <SessionDialog entry={entry} onClose={() => setDialog(null)} />}
      <GameFinishDialog entry={entry} open={dialog === 'finish'} onOpenChange={open => setDialog(open ? 'finish' : null)}
        onFinish={completion => { setDialog(null); void actions.setStatus(entry, 'COMPLETED', completion); }} />
    </>
  );
}

/** Book: current page over the edition's pages, the reading sessions and the editable total of the edition. */
export function BookProgress({ entry, records }: { entry: LibraryEntry; records: ConsumptionRecord[] }) {
  const busy = usePendingEntryIds().includes(entry.id);
  const [dialog, setDialog] = useState<'page' | 'pages' | null>(null);
  const progress = entryProgress(entry);
  const total = entry.progress.totalPages;
  const list = sessions(records, 'READING_SESSION');
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Progress value={progress.percent ?? 0} aria-label={progress.label} className="h-1.5 min-w-40 flex-1 bg-muted" />
        <span className="tabular-nums">{total ? `Página ${entry.progress.currentPage ?? 0} de ${total}, ${progress.percent ?? 0}%` : progress.label}</span>
        <Button type="button" size="sm" disabled={busy} onClick={() => setDialog('page')}><BookOpen aria-hidden />Atualizar página</Button>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        {total ? <>Total de páginas da sua edição: <span className="tabular-nums">{total}</span>.</> : 'Informe o total de páginas da sua edição para ver o percentual.'}
        {entry.cycle && <> <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setDialog('pages')}>Editar</Button></>}
      </p>
      {list.length ? (
        <SessionList>
          {list.map(s => (
            <li key={s.id}>
              <span>{longDate(s.occurredOn)}</span>
              <span className="tabular-nums">Páginas {s.startPage} a {s.endPage}</span>
              <span className="tabular-nums text-muted-foreground">{(s.endPage ?? 0) - (s.startPage ?? 0)} lidas</span>
            </li>
          ))}
        </SessionList>
      ) : <p className="text-sm text-muted-foreground">Nenhuma sessão de leitura.</p>}
      {dialog === 'page' && <PageDialog entry={entry} onClose={() => setDialog(null)} />}
      {dialog === 'pages' && <TotalPagesDialog entry={entry} onClose={() => setDialog(null)} />}
    </>
  );
}

function TotalPagesDialog({ entry, onClose }: { entry: LibraryEntry; onClose: () => void }) {
  const id = useId();
  const actions = useLibraryActions();
  const current = entry.progress.currentPage ?? 0;
  const [value, setValue] = useState(String(entry.progress.totalPages ?? ''));
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const pages = Number(value);
  const invalid = !/^\d+$/.test(value.trim()) || pages < Math.max(1, current) || pages > PAGES_MAX;
  const error = touched && invalid ? `Informe de ${Math.max(1, current)} a ${PAGES_MAX} páginas.` : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    setPending(true);
    const result = await actions.editCycle(entry, { totalPages: pages });
    setPending(false);
    if (result.ok) onClose();
  }

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title="Total de páginas da sua edição"
      description="O percentual usa este total. Ele não pode ser menor que a página atual."
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending}>Salvar</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={`${id}-pages`}>Páginas</FieldLabel>
          <Input id={`${id}-pages`} type="number" inputMode="numeric" min={Math.max(1, current)} max={PAGES_MAX} required autoFocus
            value={value} onChange={event => setValue(event.target.value)} aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-pages-error` : undefined} />
          {error && <FieldError id={`${id}-pages-error`}>{error}</FieldError>}
        </Field>
      </form>
    </ResponsiveDialog>
  );
}

/** Movie: watched on a date, or the button that marks it today. */
export function MovieProgress({ entry }: { entry: LibraryEntry }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const finished = entry.cycle?.finishedOn;
  if (entry.status === 'COMPLETED' && finished) return <p className="text-sm">Assistido em {longDate(finished)}.</p>;
  return <Button type="button" disabled={busy} onClick={() => void actions.markWatched(entry)}><Check aria-hidden />Marcar como assistido</Button>;
}
