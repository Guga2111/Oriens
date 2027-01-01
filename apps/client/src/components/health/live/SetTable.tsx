import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, Timer, Trash2, Trophy } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { HelpTip } from '@/components/health/HelpTip';
import { SetRow } from '@/components/health/live/SetRow';
import { Button } from '@/components/ui/button';
import { toast, undoToast } from '@/components/ui/sonner';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { useSessionSets } from '@/hooks/useWorkoutSession';
import { formatKg } from '@/lib/health';
import type { LiveSession } from '@/lib/live-session';
import { setValues, type PendingSet } from '@/lib/set-saver';
import { MAX_SETS, isEffective, isWarmup, lastSetFor, offeredKg } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { SessionExercise, WorkoutSet } from '@/types/health';

const DEFAULT_REPS = 10;

/** The first set to do, or the last one when all of them are done. */
const upNext = (sets: WorkoutSet[]) => (sets.find(({ done }) => !done) ?? sets[sets.length - 1])?.id;

function TableTitle({ exercise, showRir, onRir }: { exercise: SessionExercise; showRir: boolean; onRir: () => void }) {
  const { sets, bestBefore } = exercise;
  const before = bestBefore?.estimatedOneRepMaxKg ?? 0;
  const best = Math.max(0, ...sets.filter(isEffective).map(set => set.estimatedOneRepMaxKg ?? 0));
  const shown = Math.max(best, before);
  const record = bestBefore !== null && best > before;
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 text-xs tabular-nums text-muted-foreground">
        <h3 className="text-sm font-semibold text-foreground">Séries</h3>
        <span className="font-medium"><span className="sr-only">Feitas: </span>{sets.filter(({ done }) => done).length}/{sets.length}</span>
        {shown > 0 && (
          <>
            <span aria-hidden>·</span>
            <span className={cn('inline-flex items-center gap-1', record && 'font-medium text-foreground')}>
              {record && <Trophy className="size-3.5 text-primary" aria-hidden />}1RM {formatKg(shown)} kg
            </span>
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button type="button" onClick={onRir} aria-pressed={showRir} title="Mostrar ou ocultar a coluna RIR" variant={showRir ? 'secondary' : 'ghost'} size="sm" className="max-md:h-11 max-md:min-w-11">RIR</Button>
        <HelpTip term="RIR e tipos de série">
          <p><strong className="font-semibold">RIR</strong>: quantas repetições você ainda faria ao parar. 0 é falha, 2 é sobrar duas.</p>
          <p className="mt-2"><strong className="font-semibold">Tipo</strong>: A é aquecimento e não conta no volume; número é série de trabalho; F é até a falha. Toque no marcador para alternar.</p>
        </HelpTip>
      </div>
    </div>
  );
}

/**
 * The sets of an exercise. In a live workout the one of the moment opens the quick adjustment; in a finished one the sets
 * can only be corrected or removed.
 */
export function SetTable({ sessionId, saved, exercise, live, pending, showRir, onRir, finished = false, canEmpty = false, resting = false }: {
  sessionId: number;
  /** As the API has it. */
  saved: SessionExercise;
  /** As the person sees it. */
  exercise: SessionExercise;
  live: LiveSession;
  pending: ReadonlyMap<number, PendingSet>;
  showRir: boolean;
  onRir: () => void;
  finished?: boolean;
  /** Its last set may go too, because the workout has others. */
  canEmpty?: boolean;
  resting?: boolean;
}) {
  const { sets } = exercise;
  const next = upNext(sets);
  // What the person chose stays until the next set to do is another one.
  const [chosen, setChosen] = useState<{ id: number; next?: number } | null>(null);
  const [removing, setRemoving] = useState(false);
  /** In a finished workout a set cannot come back, so it is asked first. */
  const [asked, setAsked] = useState<{ set: WorkoutSet; position: number } | null>(null);
  const returnFocus = useReturnFocus(asked !== null);
  const { add, remove } = useSessionSets(sessionId, exercise.id);
  const { saver } = live;
  const active = chosen && chosen.next === next ? chosen.id : next;

  const addSet = () => {
    const last = sets[sets.length - 1];
    add.mutate({ type: 'WORKING', weightKg: last?.weightKg ?? null, reps: last?.reps ?? DEFAULT_REPS, rir: null, done: false });
  };
  const removeSet = (set: WorkoutSet, position: number) => remove.mutate(saved.sets.find(({ id }) => id === set.id) ?? set, {
    onSuccess: () => {
      setRemoving(false);
      setAsked(null);
      const message = `Série ${position} de ${exercise.exercise.name} removida`;
      if (finished) toast(message);
      else undoToast(message, () => add.mutate(setValues(set)));
    },
  });
  const toggle = (set: WorkoutSet, offered: number | null) => {
    if (!set.done) live.startRest();
    saver.edit(saved.sets.find(({ id }) => id === set.id) ?? set, set.done ? { done: false } : { done: true, weightKg: set.weightKg ?? offered, reps: set.reps ?? DEFAULT_REPS });
    void saver.save(set.id);
  };

  const columns = showRir
    ? 'grid-cols-[2rem_3.75rem_minmax(0,1fr)_minmax(0,0.8fr)_2.25rem_2.25rem] max-md:grid-cols-[2.75rem_4.25rem_minmax(0,1fr)_minmax(0,0.8fr)_2.75rem_2.75rem]'
    : 'grid-cols-[2rem_4.25rem_minmax(0,1.1fr)_minmax(0,0.9fr)_2.25rem] max-md:grid-cols-[2.75rem_4.5rem_minmax(0,1.1fr)_minmax(0,0.9fr)_2.75rem]';
  const mode = finished ? 'correct' : removing ? 'remove' : 'mark';
  return (
    <section aria-label={`Registro de séries de ${exercise.exercise.name}`} className="flex flex-col">
      <TableTitle exercise={exercise} showRir={showRir} onRir={onRir} />
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div aria-hidden className={cn('grid items-center gap-1 border-b border-border/65 px-2.5 py-2 text-center text-2xs font-medium text-muted-foreground', columns)}>
          <span>Série</span><span>Anterior</span><span>kg</span><span>Reps</span>{showRir && <span>RIR</span>}
          <span className="flex justify-center">{mode === 'mark' ? <Check className="size-3" /> : <Trash2 className="size-3" />}</span>
        </div>
        <ol className="divide-y divide-border/55">
          {sets.map((set, index) => {
            const known = saved.sets[index];
            const offered = offeredKg(sets, index) ?? (exercise.exercise.equipment === 'BODYWEIGHT' ? 0 : null);
            return (
              <SetRow key={set.id} set={set} saved={known} pending={pending.get(set.id)} position={index + 1}
                number={sets.slice(0, index + 1).filter(({ type }) => !isWarmup(type)).length}
                previous={exercise.last && lastSetFor(sets, index, exercise.last.sets)} offeredKg={offered}
                active={!finished && set.id === active && !set.done} mode={mode} canRemove={!remove.isPending && (sets.length > 1 || canEmpty)} showRir={showRir} columns={columns}
                onFocus={() => setChosen({ id: set.id, next })} onToggle={() => toggle(set, offered)} onRemove={() => (finished ? setAsked({ set, position: index + 1 }) : removeSet(set, index + 1))}
                onEdit={change => saver.edit(known, change)} onSave={() => void saver.save(set.id)} onResolve={choice => saver.resolve(set.id, choice)} />
            );
          })}
        </ol>
        {!finished && (
          <div className="flex items-center justify-between border-t border-border/60 px-3 py-1.5">
            <Button type="button" onClick={addSet} disabled={add.isPending || sets.length >= MAX_SETS} variant="ghost" size="sm" className="px-1.5 text-primary hover:text-primary max-md:h-11"><Plus aria-hidden />Adicionar série</Button>
            {!resting && <Button type="button" onClick={live.startRest} variant="ghost" size="sm" className="ml-auto px-2 text-muted-foreground max-md:h-11"><Timer aria-hidden />Descanso</Button>}
            {sets.length > 1 && (
              <Button type="button" onClick={() => setRemoving(!removing)} aria-pressed={removing} variant={removing ? 'secondary' : 'ghost'} size="sm" className="px-2 text-muted-foreground max-md:h-11">
                {removing ? 'Cancelar' : 'Remover'}
              </Button>
            )}
          </div>
        )}
      </div>
      <ResponsiveDialog open={asked !== null} onOpenChange={open => { if (!open && !remove.isPending) setAsked(null); }} className="sm:max-w-sm"
        title={`Excluir a série ${asked?.position ?? ''}?`} description="Ela sai deste treino, do volume e dos recordes. Não dá para desfazer." contentProps={{ onCloseAutoFocus: returnFocus }}
        footer={<>
          <Button type="button" variant="outline" className="max-md:h-11" disabled={remove.isPending} onClick={() => setAsked(null)}>Cancelar</Button>
          <Button type="button" variant="destructive" className="max-md:h-11" disabled={remove.isPending} onClick={() => asked && removeSet(asked.set, asked.position)}>{remove.isPending ? 'Excluindo…' : 'Excluir série'}</Button>
        </>}>
        <p className="text-sm text-muted-foreground">{exercise.exercise.name}</p>
      </ResponsiveDialog>
    </section>
  );
}

/** Goes from one exercise to the next; on the last one, adds another. */
export function ExerciseSteps({ previous, next, done, onAdd }: {
  previous?: () => void; next?: { name: string; go: () => void }; done: boolean; onAdd: () => void;
}) {
  return (
    <nav aria-label="Trocar de exercício" className="mt-3 flex items-center justify-between gap-2">
      <Button type="button" disabled={!previous} onClick={previous} variant="ghost" size="sm" className="h-11 text-muted-foreground"><ChevronLeft aria-hidden />Anterior</Button>
      {next ? (
        <Button type="button" onClick={next.go} variant={done ? 'default' : 'secondary'} size="sm" className="h-11 min-w-0 px-3"><span className="truncate">Próximo: {next.name}</span><ChevronRight aria-hidden /></Button>
      ) : (
        <Button type="button" onClick={onAdd} variant="secondary" size="sm" className="h-11 px-3"><Plus aria-hidden />Adicionar exercício</Button>
      )}
    </nav>
  );
}
