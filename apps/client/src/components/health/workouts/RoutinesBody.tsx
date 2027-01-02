import { useState } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import {
  ActiveRoutine, OtherRoutines, RoutineSwitcher, SelectedWorkout, WorkoutExercises, type RoutineView,
} from '@/components/health/workouts/RoutineSections';
import { FirstRoutine } from '@/components/health/workouts/RoutineStart';
import { SessionHistory } from '@/components/health/workouts/SessionHistory';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { writeError } from '@/hooks/useHealth';
import { useActivateRoutine, useRoutines } from '@/hooks/useRoutines';
import { blankDraft, routineDraft, routineInUse, upcoming, type RoutineDraft } from '@/lib/workout';
import type { Routine, WorkoutSession } from '@/types/health';

function RoutinesSkeleton() {
  return (
    <div role="status" aria-label="Carregando treinos" className="grid grid-cols-1 gap-8 desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" />
    </div>
  );
}

function RoutinesError({ onRetry }: { onRetry: () => void }) {
  return (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar seus treinos</EmptyTitle>
        <EmptyDescription>Suas fichas estão salvas. Tente de novo em instantes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={onRetry}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
}

interface RoutinesBodyProps extends Pick<RoutineView, 'live' | 'busy' | 'onStart' | 'onDemo'> {
  isMobile: boolean;
  onEditor: (routine: Routine | null, start: RoutineDraft) => void;
  onSeeAll: () => void;
}

/** The workout on screen: the one the person chose in this routine, the one under way or the next. */
const onScreen = (routine: Routine, chosen: number | null, live: WorkoutSession | null) =>
  routine.workouts.find(({ id }) => id === chosen) ?? routine.workouts.find(({ id }) => id === live?.workoutId) ?? upcoming(routine);

/** The routine in use, the others and the history; before the first routine, how to start one. */
export function RoutinesBody({ isMobile, live, busy, onStart, onDemo, onEditor, onSeeAll }: RoutinesBodyProps) {
  const routines = useRoutines();
  const activate = useActivateRoutine();
  const [chosen, setChosen] = useState<number | null>(null);
  const retry = () => void routines.refetch();
  if (!routines.data) return routines.isError ? <RoutinesError onRetry={retry} /> : <RoutinesSkeleton />;

  const stale = routines.isError && (
    <div className="mb-6"><WorkFeedback error message="Não foi possível atualizar. Os dados abaixo podem estar desatualizados." retry={retry} retryLabel="Tentar de novo" /></div>
  );
  const routine = routineInUse(routines.data);
  if (!routine) return (
    <>
      {stale}
      <div className="flex flex-col gap-8">
        <FirstRoutine onPick={template => onEditor(null, routineDraft(template))} onBlank={() => onEditor(null, blankDraft())} />
        <SessionHistory />
      </div>
    </>
  );
  const view: RoutineView = {
    routine, others: routines.data.filter(({ id }) => id !== routine.id), workout: onScreen(routine, chosen, live), live,
    busy: busy || activate.isPending, onStart, onDemo, onSelect: setChosen,
    onEdit: edited => onEditor(edited, routineDraft(edited)),
    onActivate: other => activate.mutate(other.id, {
      onSuccess: () => toast.success(`${other.name} é a ficha ativa`),
      onError: error => toast.error(writeError(error, 'Não foi possível trocar de ficha. Tente de novo em instantes.')),
    }),
  };
  return (
    <>
      {stale}
      {isMobile ? (
        <div className="flex flex-col gap-7"><SelectedWorkout view={view} /><RoutineSwitcher view={view} /><SessionHistory /></div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-7"><ActiveRoutine view={view} /><OtherRoutines view={view} /></div>
          <div className="flex min-w-0 flex-col gap-7"><WorkoutExercises view={view} onSeeAll={onSeeAll} /><SessionHistory /></div>
        </div>
      )}
    </>
  );
}
