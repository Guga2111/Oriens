import { useId, useRef, useState } from 'react';
import { Check, Trash2, Trophy } from 'lucide-react';
import { ActiveSetPanel } from '@/components/health/live/ActiveSetPanel';
import { SetNumberInput } from '@/components/health/live/SetNumberInput';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SuccessCheck } from '@/components/ui/success-check';
import type { PendingSet } from '@/lib/set-saver';
import { KG_MAX, REPS_MAX, RIR_MAX, beatRecord, formatWeight, setText } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { LastSet, SetType, SetValues, WorkoutSet } from '@/types/health';

const KINDS: Record<SetType, { name: string; next: SetType; mark?: string; finish?: string; tone?: string }> = {
  WARMUP: { name: 'aquecimento', next: 'WORKING', mark: 'A', finish: 'Concluir aquecimento', tone: 'bg-now/15 text-now' },
  WORKING: { name: 'trabalho', next: 'FAILURE' },
  FAILURE: { name: 'até a falha', next: 'WARMUP', mark: 'F', finish: 'Concluir série até a falha', tone: 'bg-primary/15 text-primary' },
};

export interface SetActions {
  /** Keeps a change while a number is typed; `save` sends it. */
  onEdit: (change: Partial<SetValues>) => void;
  onSave: () => void;
  onResolve: (choice: 'mine' | 'theirs') => void;
}

interface SetRowProps extends SetActions {
  /** As the API has it. */
  saved: WorkoutSet;
  /** As the person sees it, with what is still to be saved. */
  set: WorkoutSet;
  pending?: PendingSet;
  /** From 1, among all the sets. */
  position: number;
  /** From 1, among the ones that are not warm-up. */
  number: number;
  previous: LastSet | null;
  /** The weight of the set before, for one that never had its own. */
  offeredKg: number | null;
  active: boolean;
  mode: 'mark' | 'remove' | 'correct';
  canRemove: boolean;
  showRir: boolean;
  columns: string;
  onFocus: () => void;
  onToggle: () => void;
  onRemove: () => void;
}

const CELL = 'h-11 max-md:h-11 rounded-md border-0 bg-transparent px-1 text-center text-sm font-semibold tabular-nums text-foreground transition-colors placeholder:text-muted-foreground hover:bg-muted/50 focus:bg-card focus-visible:ring-offset-0 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-now';
/** On a phone, 44 px to touch without growing what is seen. */
const TOUCH = 'relative after:absolute after:-inset-x-0.5 after:-inset-y-1.5 max-md:after:-inset-1.5';

function KindButton({ set, position, number, onClick }: { set: WorkoutSet; position: number; number: number; onClick: () => void }) {
  const kind = KINDS[set.type];
  const mark = kind.mark ?? String(number);
  return (
    <SurfaceButton onClick={onClick} aria-label={`${mark}: série ${position}, ${kind.name}. Alternar tipo`} title="Alternar entre aquecimento, trabalho e falha"
      className={cn(TOUCH, 'mx-auto flex size-8 min-h-0 items-center justify-center rounded-md transition-colors hover:bg-muted max-md:min-h-0')}>
      <span className={cn('inline-flex size-6 items-center justify-center rounded-md text-xs font-bold tabular-nums', kind.tone ?? (set.done ? 'text-muted-foreground' : 'text-foreground'))}>{mark}</span>
    </SurfaceButton>
  );
}

function PreviousButton({ previous, record, onCopy }: { previous: LastSet | null; record: boolean; onCopy: () => void }) {
  return (
    <SurfaceButton disabled={!previous} onClick={onCopy} title="Copiar carga e repetições da última vez"
      className="flex min-h-11 w-full flex-col max-md:min-h-11 items-center justify-center rounded-md text-center transition-colors hover:bg-muted/60 disabled:cursor-default disabled:opacity-100 [&_svg]:size-3">
      <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground max-md:text-2xs">{previous ? setText(previous) : '—'}</span>
      {record && <span className="inline-flex items-center gap-0.5 text-2xs font-semibold leading-tight text-primary"><Trophy className="size-3" aria-hidden />PR</span>}
      {previous && <span className="sr-only">: copiar da última vez</span>}
    </SurfaceButton>
  );
}

function RirCell({ set, position, onFocus, onRir }: { set: WorkoutSet; position: number; onFocus: () => void; onRir: (rir: number | null) => void }) {
  return (
    <Select value={set.rir === null ? 'none' : String(set.rir)} onValueChange={value => onRir(value === 'none' ? null : Number(value))}>
      <SelectTrigger onFocus={onFocus} aria-label={`RIR da série ${position}`}
        className={cn('h-11 justify-center rounded-md border-0 bg-transparent px-0 font-semibold tabular-nums hover:bg-muted/50 focus:ring-offset-0 max-md:h-11 [&>svg]:hidden', set.done ? 'text-muted-foreground' : 'text-foreground')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" className="min-w-20">
        <SelectItem value="none">—</SelectItem>
        {Array.from({ length: RIR_MAX + 1 }, (_, rir) => <SelectItem key={rir} value={String(rir)}>{rir}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** A set that is not saved says so here, and what was typed stays until the person decides. UnsavedNotice announces it. */
function PendingNotice({ pending, saved, position, onSave, onResolve }: Pick<SetRowProps, 'saved' | 'position' | 'onSave' | 'onResolve'> & { pending: PendingSet }) {
  if (pending.state !== 'failed' && pending.state !== 'conflict') return null;
  const conflict = pending.state === 'conflict';
  const there = saved.weightKg === null || saved.reps === null ? 'sem carga' : setText({ weightKg: saved.weightKg, reps: saved.reps });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-now/30 bg-now/10 px-3 py-2 text-xs text-foreground">
      <span className="min-w-0"><strong className="font-semibold">Série {position}:</strong> {pending.message}{conflict && ` Lá está ${there}${saved.done ? ', feita' : ''}.`}</span>
      <span className="flex gap-2">
        {conflict ? (
          <>
            <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => onResolve('mine')}>Manter o meu</Button>
            <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => onResolve('theirs')}>Usar o de lá</Button>
          </>
        ) : <Button type="button" size="sm" variant="outline" className="h-11" onClick={onSave}>Tentar de novo</Button>}
      </span>
    </div>
  );
}

/** One set: the values in the row and, when it is the one of the moment, the quick adjustment right below. */
export function SetRow({
  saved, set, pending, position, number, previous, offeredKg, active, mode, canRemove, showRir, columns, onFocus, onToggle, onRemove, onEdit, onSave, onResolve,
}: SetRowProps) {
  const noticeId = useId();
  const doneRef = useRef<HTMLButtonElement>(null);
  const weightRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<{ field: 'weightKg' | 'reps'; text: string } | null>(null);
  const change = (next: Partial<SetValues>) => { setNotice(null); onEdit(next); };
  const commit = (next: Partial<SetValues>) => { change(next); onSave(); };
  const toggle = () => {
    if (!set.done && set.weightKg === null && offeredKg === null) {
      setNotice({ field: 'weightKg', text: 'Informe a carga. Sem carga, use 0.' });
      weightRef.current?.focus();
      return;
    }
    setNotice(null);
    onToggle();
  };
  const finish = () => {
    // The panel folds with the focus in it: it goes to the button that says the set is done.
    doneRef.current?.focus({ preventScroll: true });
    toggle();
  };
  const input = cn(CELL, set.done && 'text-foreground/75', active && 'text-base font-bold');
  const describedBy = (field: 'weightKg' | 'reps') => (notice?.field === field ? noticeId : undefined);
  const kind = KINDS[set.type];

  return (
    <li tabIndex={-1} data-set={set.id} className={cn('relative transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', active && 'bg-muted/25')}>
      {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-primary" />}
      <div className={cn('grid items-center gap-1 px-2.5 py-1', columns)}>
        <KindButton set={set} position={position} number={number} onClick={() => commit({ type: kind.next })} />
        <PreviousButton previous={previous} record={set.done && beatRecord(set)} onCopy={() => { if (previous) { commit({ weightKg: previous.weightKg, reps: previous.reps }); onFocus(); } }} />
        <SetNumberInput inputRef={weightRef} min={0} max={KG_MAX} value={set.weightKg} offered={offeredKg} onFocus={onFocus} onValue={weightKg => change({ weightKg })} onLeave={onSave}
          onReject={kept => setNotice({ field: 'weightKg', text: `Carga vai de 0 a ${KG_MAX} kg, com até 2 casas.${kept === null ? '' : ` Mantido: ${formatWeight(kept)} kg.`}` })}
          aria-describedby={describedBy('weightKg')} aria-label={`Carga da série ${position} em kg`} className={input} />
        <SetNumberInput min={1} max={REPS_MAX} integer value={set.reps} onFocus={onFocus} onValue={reps => change({ reps })} onLeave={onSave}
          onReject={kept => setNotice({ field: 'reps', text: `Use de 1 a ${REPS_MAX} reps inteiras.${kept === null ? '' : ` Mantido: ${kept}.`}` })}
          aria-describedby={describedBy('reps')} aria-label={`Repetições da série ${position}`} className={input} />
        {showRir && <RirCell set={set} position={position} onFocus={onFocus} onRir={rir => commit({ rir })} />}
        <div className="flex justify-center">
          {mode === 'mark' ? (
            <Button ref={doneRef} type="button" variant="ghost" size="icon" onClick={toggle} aria-pressed={set.done} aria-label={`Marcar série ${position}`}
              className={cn(TOUCH, 'size-8 rounded-full transition-colors max-md:min-h-0 max-md:min-w-0',
                set.done ? 'bg-positive text-background hover:bg-positive hover:text-background'
                  : active ? 'border border-primary/45 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground'
                    : 'border border-border text-muted-foreground hover:border-positive hover:text-positive')}>
              {set.done ? <SuccessCheck /> : <Check className="size-4 stroke-[2.5]" aria-hidden />}
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="icon" disabled={!canRemove} onClick={onRemove} aria-label={`Remover série ${position}`} className={cn(TOUCH, 'max-md:min-h-0 max-md:min-w-0')}>
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {notice && <p id={noticeId} role="status" className="px-3 pb-2 text-xs tabular-nums text-foreground">{notice.text}</p>}
      {pending && <PendingNotice pending={pending} saved={saved} position={position} onSave={onSave} onResolve={onResolve} />}
      <Collapse open={active && mode === 'mark'}>
        <ActiveSetPanel weightKg={set.weightKg ?? offeredKg} reps={set.reps ?? 1} rir={set.rir} title={kind.finish ?? `Concluir série ${number}`} showRir={showRir} onChange={commit} onDone={finish} />
      </Collapse>
    </li>
  );
}
