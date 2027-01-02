import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ExerciseDemoDialog } from '@/components/health/library/ExerciseDemoDialog';
import { ActiveExercise } from '@/components/health/live/ActiveExercise';
import { AddExercisesDialog } from '@/components/health/live/AddExercisesDialog';
import { FinishDialog } from '@/components/health/live/FinishDialog';
import { LiveHeader } from '@/components/health/live/LiveHeader';
import { MusclesDialog } from '@/components/health/live/MusclesDialog';
import { PrCelebration } from '@/components/health/live/PrCelebration';
import { RestTimer } from '@/components/health/live/RestTimer';
import { ExerciseSteps, SetTable } from '@/components/health/live/SetTable';
import { SwapExerciseDialog } from '@/components/health/live/SwapExerciseDialog';
import { UnsavedNotice } from '@/components/health/live/UnsavedNotice';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { toast, undoToast } from '@/components/ui/sonner';
import { writeError } from '@/hooks/useHealth';
import { useLatest } from '@/hooks/useLatest';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isConflict, useFinishWorkout, useFreshSession, useLeaveLive, useLiveOf, useLiveSession, useSessionExercises } from '@/hooks/useWorkoutSession';
import { formatKg } from '@/lib/health';
import { beatRecord, isComplete, isWarmup, recordOf, refKey, sameExercise, shortName, totalsOf, withPending, type NewRecord } from '@/lib/workout';
import type { Exercise, SessionExercise, WorkoutSession, WorkoutSet, WorkoutTotals } from '@/types/health';

/** The workout as it was when it ended: the API drops the sets that were not done. */
export type WorkoutEnd = { totals: WorkoutTotals; plannedEffective: number };
type DialogName = 'muscles' | 'swap' | 'add' | 'finish' | 'demo';
const WORKOUTS = '/health/workouts';

function EmptySession({ onAdd }: { onAdd: () => void }) {
  return (
    <Empty className="mx-auto max-w-lg flex-none border border-dashed">
      <EmptyHeader>
        <EmptyTitle className="text-base">Monte o treino na hora</EmptyTitle>
        <EmptyDescription>Escolha o que vai fazer agora. Dá para adicionar mais durante o treino.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" className="max-md:h-11" onClick={onAdd}><Plus aria-hidden />Adicionar exercícios</Button></EmptyContent>
    </Empty>
  );
}

/** Says what a set that was just saved achieved, once for each set. */
function useRecords(session: WorkoutSession) {
  const [record, setRecord] = useState<NewRecord | null>(null);
  const sessionRef = useLatest(session);
  const { told } = useLiveOf()(session.id);
  // The records this screen opens with are old news, even when their set is marked again.
  const [known] = useState(() => new Set(session.exercises.flatMap(({ sets }) => sets).filter(beatRecord).map(({ id }) => id)));
  const onMarked = useCallback((set: WorkoutSet) => {
    const item = sessionRef.current.exercises.find(({ sets }) => sets.some(({ id }) => id === set.id));
    const news = item && recordOf(item, set);
    if (!news || known.has(set.id) || told.has(set.id)) return;
    told.add(set.id);
    if ('celebrate' in news) setRecord(news.celebrate);
    else toast(`Novo PR em ${item.exercise.name}! 1RM estimado: ${formatKg(news.oneRepMaxKg)} kg`);
  }, [known, told, sessionRef]);
  return { record, close: () => setRecord(null), onMarked };
}

/** Swapping and taking out the exercise on screen. Neither goes over a set that is not saved. */
function useExerciseChange(session: WorkoutSession, item: SessionExercise | undefined, done: () => void) {
  const { live } = useLiveSession(session.id);
  const { swap, remove, add } = useSessionExercises(session);
  const [blocked, setBlocked] = useState<string | null>(null);
  const error = swap.error ?? remove.error;
  const saved = async () => {
    const unsaved = await live.saver.flush();
    const stuck = item?.sets.some(({ id }) => unsaved.includes(id));
    setBlocked(stuck ? 'Há uma série deste exercício que não foi salva. Salve-a antes de mudar.' : null);
    return !stuck;
  };
  return {
    busy: swap.isPending || remove.isPending,
    error: blocked ?? (error ? (isConflict(error) ? 'O treino mudou em outro lugar. Confira e tente de novo.' : writeError(error, 'Não foi possível mudar o treino. Tente de novo em instantes.')) : null),
    reset: () => { setBlocked(null); swap.reset(); remove.reset(); },
    swapTo: async (to: Exercise) => {
      if (!item || !(await saved())) return;
      swap.mutate({ from: item.id, to }, {
        onSuccess: next => {
          done();
          live.open(next.exercises.find(({ exercise }) => sameExercise(exercise, to))?.id ?? null);
          toast(`Exercício substituído por ${to.name}`);
        },
      });
    },
    takeOut: async () => {
      if (!item || !(await saved())) return;
      const { exercise, sets } = item;
      const index = session.exercises.findIndex(({ id }) => id === item.id);
      remove.mutate(item.id, {
        onSuccess: next => {
          done();
          live.open(next.exercises[Math.max(0, index - 1)]?.id ?? null);
          if (sets.some(set => set.done)) toast(`${exercise.name} saiu do treino`);
          else undoToast(`${exercise.name} saiu do treino`, () => add.mutate([exercise], {
            onSuccess: back => live.open(back.exercises.find(entry => refKey(entry.exercise) === refKey(exercise))?.id ?? null),
            onError: failure => toast.error(writeError(failure, 'Não foi possível devolver o exercício. Adicione-o pelo botão +.')),
          }));
        },
      });
    },
  };
}

/** The workout under way, on a clean screen: one exercise at a time and one touch per set. */
export function LiveWorkout({ session: opened, onEnd }: { session: WorkoutSession; onEnd: (end: WorkoutEnd | null) => void }) {
  const session = useFreshSession(opened);
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const body = useRef<HTMLElement>(null);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [showRir, setShowRir] = useState(true);
  const records = useRecords(session);
  const { live, pending, activeId, rest } = useLiveSession(session.id, records.onMarked);
  const { finish, busy, error, clearError } = useFinishWorkout(session);
  useLeaveLive(session.id);

  const exercises = withPending(session, pending);
  const totals = totalsOf(exercises);
  // Without a choice, the first exercise with something to do.
  const at = exercises.findIndex(({ id }) => id === activeId);
  const index = at >= 0 ? at : Math.max(0, exercises.findIndex(item => !isComplete(item)));
  const item = exercises[index] as SessionExercise | undefined;
  const itemId = item?.id;
  const change = useExerciseChange(session, item, () => setDialog(null));
  const toggle = (name: DialogName) => (open: boolean) => { setDialog(open ? name : null); change.reset(); clearError(); };
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [itemId]);
  // Kept as the choice, so marking its last set does not take the person to another exercise.
  useEffect(() => { if (itemId !== undefined) live.open(itemId); }, [live, itemId]);

  const end = async () => {
    // Told before the answer, which changes this screen for the result at once.
    onEnd({ totals, plannedEffective: exercises.flatMap(({ sets }) => sets).filter(({ type }) => !isWarmup(type)).length });
    const result = await finish();
    if (result === 'SAVED') return;
    onEnd(null);
    if (result === 'DISCARDED') {
      toast('Treino descartado. Nenhuma série foi feita.');
      navigate(WORKOUTS, { replace: true });
      return;
    }
    if (result !== 'UNSAVED') return;
    setDialog(null);
    const unsaved = live.saver.getSnapshot();
    const stuck = exercises.find(({ sets }) => sets.some(({ id }) => unsaved.has(id)));
    if (!stuck) return;
    live.open(stuck.id);
    toast.error(`O treino continua aberto: a série ${stuck.sets.findIndex(({ id }) => unsaved.has(id)) + 1} de ${stuck.exercise.name} não foi salva.`);
  };
  const open = (position: number) => live.open(exercises[position].id);

  return (
    <div className="relative flex h-dvh min-h-0 flex-col bg-background">
      <LiveHeader name={session.name} startedAt={session.startedAt} totals={totals} exercises={exercises} current={item} isMobile={isMobile} busy={busy}
        onBack={() => navigate(WORKOUTS)} onFinish={() => (totals.doneSets < totals.totalSets ? setDialog('finish') : void end())} onDiscard={() => void end()}
        onExercise={live.open} onAdd={() => setDialog('add')} onMuscles={() => setDialog('muscles')} />
      <main ref={body} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-40 pt-4 focus:outline-none md:px-6">
        {error && dialog !== 'finish' && <div className="mx-auto max-w-lg pb-4 desktop:max-w-5xl"><WorkFeedback error message={error} /></div>}
        {!item ? <EmptySession onAdd={() => setDialog('add')} /> : (
          <div key={item.id} className="mx-auto grid max-w-lg grid-cols-1 items-start gap-4 desktop:max-w-5xl desktop:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <ActiveExercise sessionId={session.id} item={item} isMobile={isMobile} onSwap={() => setDialog('swap')} onDemo={() => setDialog('demo')} />
            <div className="min-w-0">
              <SetTable sessionId={session.id} saved={session.exercises[index]} exercise={item} live={live} pending={pending} showRir={showRir} onRir={() => setShowRir(!showRir)} resting={rest !== null} />
              <ExerciseSteps previous={index > 0 ? () => open(index - 1) : undefined} done={isComplete(item)} onAdd={() => setDialog('add')}
                next={exercises[index + 1] && { name: exercises[index + 1].exercise.name, go: () => open(index + 1) }} />
            </div>
          </div>
        )}
      </main>
      <div className="pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(30rem,calc(100%-1.25rem))] -translate-x-1/2 flex-col gap-2">
        <UnsavedNotice exercises={exercises} pending={pending} onRetry={() => void live.saver.flush()} onShow={live.open} />
        <RestTimer rest={rest} live={live} />
      </div>

      {item && <MusclesDialog open={dialog === 'muscles'} name={shortName(session.name)} exercise={item.exercise} exercises={exercises} onOpenChange={toggle('muscles')} />}
      {item && <SwapExerciseDialog open={dialog === 'swap'} target={item} session={exercises} busy={change.busy} error={change.error} onOpenChange={toggle('swap')} onSwap={exercise => void change.swapTo(exercise)} onRemove={() => void change.takeOut()} />}
      <ExerciseDemoDialog exercise={dialog === 'demo' && item ? item.exercise : null} onClose={() => setDialog(null)} />
      <AddExercisesDialog open={dialog === 'add'} session={session} onOpenChange={toggle('add')} onAdded={live.open} />
      <FinishDialog open={dialog === 'finish'} done={totals.doneSets} pending={totals.totalSets - totals.doneSets} busy={busy} error={error} onOpenChange={toggle('finish')} onFinish={() => void end()} />
      <PrCelebration record={records.record} onClose={records.close} fallback={body} />
    </div>
  );
}
