import { SwitchWorkoutDialog } from '@/components/health/workouts/SwitchWorkoutDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useStartWorkout, type StartWorkout } from '@/hooks/useStartWorkout';
import { dayAndMonth, formatInt, weekday, workoutToday, type WorkoutToday } from '@/lib/health';
import { plural } from '@/lib/workout';
import type { HealthSummary, NextWorkout } from '@/types/health';

const planOf = (next: NextWorkout) =>
  `${plural(next.exercises, 'exercício', 'exercícios')} · ${plural(next.sets, 'série', 'séries')}`;

type Content = { title: string; detail: string; badge?: string; action?: { label: string; run: (start: StartWorkout) => void; again?: boolean } };
function content(today: WorkoutToday): Content {
  switch (today.state) {
    case 'LIVE': return {
      title: today.workout.name, badge: 'Em andamento', action: { label: 'Continuar', run: start => start.open(today.workout.sessionId) },
      detail: `${today.workout.totals.doneSets} de ${plural(today.workout.totals.totalSets, 'série feita', 'séries feitas')}`,
    };
    case 'DONE': return {
      title: today.workout.name, badge: 'Feito', action: { label: 'Repetir', again: true, run: start => void start.repeat(today.workout.sessionId) },
      detail: `${plural(today.workout.totals.doneSets, 'série', 'séries')} · ${formatInt(today.workout.totals.volumeKg)} kg de volume`,
    };
    case 'PLANNED': return {
      title: today.next.name, badge: 'Hoje', detail: planOf(today.next),
      action: { label: 'Iniciar', run: start => void start.start({ workoutId: today.next.workoutId, name: today.next.name }) },
    };
    case 'LATER': return {
      title: 'Hoje é descanso',
      detail: `Próximo: ${today.next.name}, ${weekday(today.next.day!)}, ${dayAndMonth(today.next.day!)} · ${planOf(today.next)}`,
    };
    case 'NONE': return { title: 'Nenhum treino para hoje', detail: 'Sua rotina ainda não tem treinos. Quando tiver, o do dia aparece aqui.' };
  }
}

/** The workout of today and how much of it is done. The button goes straight to the live workout. */
export function TodayWorkoutCard({ summary }: { summary: HealthSummary }) {
  const { title, detail, badge, action } = content(workoutToday(summary));
  const start = useStartWorkout();
  return (
    <article className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-words text-lg font-semibold leading-tight tracking-tight desktop:text-sm">{title}</h2>
          {badge && <Badge variant="outline" className="shrink-0 border-primary/45 bg-card text-primary">{badge}</Badge>}
        </div>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground desktop:text-xs">{detail}</p>
      </div>
      {action && (
        <Button type="button" size="sm" variant={action.again ? 'outline' : 'default'} disabled={start.busy} onClick={() => action.run(start)}>{action.label}</Button>
      )}
      <SwitchWorkoutDialog start={start} />
    </article>
  );
}
