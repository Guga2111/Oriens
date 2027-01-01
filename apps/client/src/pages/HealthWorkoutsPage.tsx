import { useState } from 'react';
import { Plus } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderSearch } from '@/components/common/HeaderSearch';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { CustomExerciseDialog, type ExerciseSeed } from '@/components/health/library/CustomExerciseDialog';
import { ExerciseDemoDialog } from '@/components/health/library/ExerciseDemoDialog';
import { ExerciseLibrary } from '@/components/health/library/ExerciseLibrary';
import { LiveWorkoutMenu } from '@/components/health/workouts/LiveWorkoutMenu';
import { RoutineEditorDialog } from '@/components/health/workouts/RoutineEditorDialog';
import { RoutinesBody } from '@/components/health/workouts/RoutinesBody';
import { SwitchWorkoutDialog } from '@/components/health/workouts/SwitchWorkoutDialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { useExerciseLibrary, useReadCustomExercise } from '@/hooks/useExercises';
import { writeError } from '@/hooks/useHealth';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useRoutines } from '@/hooks/useRoutines';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useCurrentSession } from '@/hooks/useWorkoutSession';
import { FREE_WORKOUT, blankDraft, routineInUse, upcoming, type RoutineDraft } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { CustomExercise, Exercise, Routine } from '@/types/health';

type Subview = 'routines' | 'library';
/** `key` changes at each opening, so a form never starts with what another one left. */
type Opened<T> = T & { open: boolean; key: number };
const NO_SEED: ExerciseSeed = { name: '', muscle: 'BACK' };

/** Treinos: the routines with what comes next, the history, and the library of exercises. */
export default function HealthWorkoutsPage() {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [subview, setSubview] = useState<Subview>('routines');
  const [search, setSearch] = useState({ open: false, query: '' });
  const [demo, setDemo] = useState<Exercise | null>(null);
  const [editor, setEditor] = useState<Opened<{ routine: Routine | null; start: RoutineDraft }>>(() => ({ open: false, key: 0, routine: null, start: blankDraft() }));
  const [form, setForm] = useState<Opened<{ exercise: CustomExercise | null; seed: ExerciseSeed }>>({ open: false, key: 0, exercise: null, seed: NO_SEED });
  const routines = useRoutines();
  const live = useCurrentSession().data ?? null;
  const library = useExerciseLibrary();
  const readCustom = useReadCustomExercise();
  const start = useStartWorkout();
  const inLibrary = subview === 'library';
  const routine = routineInUse(routines.data);
  const next = routine && upcoming(routine);
  const total = library.data ? ` (${library.data.length})` : '';

  const openEditor = (edited: Routine | null, draft: RoutineDraft) => setEditor(before => ({ open: true, key: before.key + 1, routine: edited, start: draft }));
  const openForm = (seed: Partial<ExerciseSeed> = {}, exercise: CustomExercise | null = null) =>
    setForm(before => ({ open: true, key: before.key + 1, exercise, seed: { ...NO_SEED, ...seed } }));
  const editExercise = async ({ id }: Exercise) => {
    try {
      openForm({}, await readCustom(id));
    } catch (error) {
      toast.error(writeError(error, 'Não foi possível abrir o exercício. Tente de novo em instantes.'));
    }
  };
  const startWorkout = ({ id, name }: { id: number; name: string }) => (live?.workoutId === id ? start.open(live.id) : void start.start({ workoutId: id, name }));

  return (
    <div className="mx-auto w-full max-w-7xl">
      <h1 className="sr-only">Treinos</h1>
      <HeaderActions>
        {inLibrary && (
          <HeaderSearch label="Buscar exercício" inputLabel="Buscar exercício" placeholder="Buscar exercício" value={search.query} open={search.open}
            onChange={query => setSearch(before => ({ ...before, query }))} onOpenChange={open => setSearch(before => ({ ...before, open }))} />
        )}
        {/* On a phone the open search takes the place of the other actions. */}
        {!(isMobile && inLibrary && search.open) && (
          <>
            <SegmentedControl<Subview> label="Visão de treinos" value={subview} onChange={setSubview}
              className={cn(isMobile && '[&>button]:relative [&>button]:after:absolute [&>button]:after:-inset-y-2.5 [&>button]:after:inset-x-0 [&>button]:max-md:min-h-0 [&>button]:max-md:min-w-0 [&>button]:max-md:px-2')}
              options={[{ value: 'routines', label: 'Fichas' }, { value: 'library', label: `${isMobile ? 'Bib.' : 'Biblioteca'}${total}` }]} />
            {!inLibrary && routine && (
              <Button type="button" size="sm" variant="outline" aria-label="Nova ficha" onClick={() => openEditor(null, blankDraft())} className={cn(isMobile && 'relative size-7 px-0 after:absolute after:-inset-2.5 max-md:min-h-0 max-md:min-w-0')}>
                <Plus aria-hidden />{!isMobile && <span>Nova ficha</span>}
              </Button>
            )}
            <LiveWorkoutMenu compact={isMobile} live={live} next={next && next.id !== live?.workoutId ? { name: next.name, exercises: next.exercises.length } : null} busy={start.busy}
              onContinue={() => live && start.open(live.id)} onStart={() => next && startWorkout(next)} onFree={() => void start.start({ workoutId: null, name: FREE_WORKOUT })} />
          </>
        )}
      </HeaderActions>
      {inLibrary ? (
        <section aria-label="Biblioteca de exercícios">
          <ExerciseLibrary isMobile={isMobile} query={search.query} onClearQuery={() => setSearch({ open: false, query: '' })} onOpen={setDemo} onCreate={openForm} />
        </section>
      ) : (
        <RoutinesBody isMobile={isMobile} live={live} busy={start.busy} onStart={startWorkout} onDemo={setDemo} onEditor={openEditor} onSeeAll={() => setSubview('library')} />
      )}
      <ExerciseDemoDialog exercise={demo} onClose={() => setDemo(null)} live={live} busy={start.busy} onTrain={exercise => void start.train(exercise)} onEdit={exercise => void editExercise(exercise)} />
      <RoutineEditorDialog key={`routine-${editor.key}`} open={editor.open} routine={editor.routine} start={editor.start} onOpenChange={open => setEditor(before => ({ ...before, open }))}
        onCreateExercise={name => openForm({ name })} />
      <CustomExerciseDialog key={`exercise-${form.key}`} open={form.open} exercise={form.exercise} seed={form.seed} onOpenChange={open => setForm(before => ({ ...before, open }))} />
      <SwitchWorkoutDialog start={start} />
    </div>
  );
}
