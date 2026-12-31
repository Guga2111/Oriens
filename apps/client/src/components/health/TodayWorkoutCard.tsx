import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HEALTH_TABS, dayAndMonth, formatInt, weekday, workoutToday, type WorkoutToday } from '@/lib/health';
import type { HealthSummary, NextWorkout } from '@/types/health';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const planOf = (next: NextWorkout) =>
  `${plural(next.exercises, 'exercício', 'exercícios')} · ${plural(next.sets, 'série', 'séries')}`;

function content(today: WorkoutToday): { title: string; detail: string; badge?: string; action?: string } {
  switch (today.state) {
    case 'LIVE': return {
      title: today.workout.name, badge: 'Em andamento', action: 'Continuar',
      detail: `${today.workout.totals.doneSets} de ${plural(today.workout.totals.totalSets, 'série feita', 'séries feitas')}`,
    };
    case 'DONE': return {
      title: today.workout.name, badge: 'Feito', action: 'Repetir',
      detail: `${plural(today.workout.totals.doneSets, 'série', 'séries')} · ${formatInt(today.workout.totals.volumeKg)} kg de volume`,
    };
    case 'PLANNED': return { title: today.next.name, badge: 'Hoje', action: 'Iniciar', detail: planOf(today.next) };
    case 'LATER': return {
      title: 'Hoje é descanso',
      detail: `Próximo: ${today.next.name}, ${weekday(today.next.day!)}, ${dayAndMonth(today.next.day!)} · ${planOf(today.next)}`,
    };
    case 'NONE': return { title: 'Nenhum treino para hoje', detail: 'Sua rotina ainda não tem treinos. Quando tiver, o do dia aparece aqui.' };
  }
}

/** The workout of today and how much of it is done. The button only exists while Treinos has a screen to go to. */
export function TodayWorkoutCard({ summary }: { summary: HealthSummary }) {
  const { title, detail, badge, action } = content(workoutToday(summary));
  return (
    <article className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-words text-lg font-semibold leading-tight tracking-tight desktop:text-sm">{title}</h2>
          {badge && <Badge variant="outline" className="shrink-0 border-primary/45 bg-card text-primary">{badge}</Badge>}
        </div>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground desktop:text-xs">{detail}</p>
      </div>
      {action && HEALTH_TABS.workouts && (
        <Button asChild size="sm" variant={action === 'Repetir' ? 'outline' : 'default'}>
          <Link to={HEALTH_TABS.workouts}>{action}</Link>
        </Button>
      )}
    </article>
  );
}
