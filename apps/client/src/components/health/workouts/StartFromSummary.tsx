import { LiveWorkoutMenu } from '@/components/health/workouts/LiveWorkoutMenu';
import { SwitchWorkoutDialog } from '@/components/health/workouts/SwitchWorkoutDialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { workoutToday } from '@/lib/health';
import { FREE_WORKOUT, setCount } from '@/lib/workout';
import type { HealthSummary } from '@/types/health';

/** The live workout from the header of the Resumo, with what its one request already brought. */
export function StartFromSummary({ summary }: { summary: HealthSummary }) {
  const compact = useMediaQuery('(max-width: 767px)');
  const start = useStartWorkout();
  const today = workoutToday(summary);
  const live = today.state === 'LIVE' ? today.workout : null;
  const next = summary.nextWorkout && summary.nextWorkout.name !== live?.name ? summary.nextWorkout : null;
  return (
    <>
      <LiveWorkoutMenu compact={compact} busy={start.busy} next={next}
        live={live && { name: live.name, progress: `${live.totals.doneSets} de ${setCount(live.totals.totalSets)}` }}
        onContinue={() => live && start.open(live.sessionId)}
        onStart={() => next && void start.start({ workoutId: next.workoutId, name: next.name })}
        onFree={() => void start.start({ workoutId: null, name: FREE_WORKOUT })} />
      <SwitchWorkoutDialog start={start} />
    </>
  );
}
