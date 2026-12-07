import { Clock, Flame, Repeat } from 'lucide-react';
import { formatGoalHabitRecurrence, formatHabitTime } from '@/lib/goal-checklist';
import { formatStreakValue } from '@/lib/habits';
import { formatRate, rate } from '@/lib/statistics';
import { cn } from '@/lib/utils';
import type { GoalHabitView } from '@/types/goals';

interface GoalChecklistHabitsStripProps {
  title: string;
  habits: GoalHabitView[];
  className?: string;
}

/**
 * Informational strip for habits supporting a goal or milestone.
 * Habits are NEVER mixed with task completion checkboxes (D6 / Editorial Checklist).
 */
export function GoalChecklistHabitsStrip({
  title,
  habits,
  className,
}: GoalChecklistHabitsStripProps) {
  if (habits.length === 0) return null;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Repeat aria-hidden className="size-3.5 shrink-0" />
        <span>{title}</span>
      </div>
      <ul className="space-y-1.5" aria-label={title}>
        {habits.map(habit => {
          const habitRate = rate(habit.completed, habit.expected);
          const weekly = habit.weeklyTarget !== null;
          const recurrence = formatGoalHabitRecurrence(habit);
          const formattedTime = formatHabitTime(habit.startTime);

          return (
            <li
              key={habit.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card/80 px-3 py-2 text-sm"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Repeat aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate font-medium text-foreground" title={habit.name}>
                  {habit.name}
                </span>
                <span className="hidden text-xs text-muted-foreground sm:inline">·</span>
                <span className="text-xs text-muted-foreground">{recurrence}</span>
                {formattedTime && (
                  <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                    <Clock aria-hidden className="size-3 shrink-0" />
                    {formattedTime}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums text-muted-foreground">
                <span aria-label={`Taxa de consistência: ${formatRate(habitRate)}`}>
                  {habit.completed} de {habit.expected} ({formatRate(habitRate)})
                </span>
                <span
                  className="inline-flex items-center gap-1 font-medium text-foreground"
                  aria-label={`Sequência atual: ${formatStreakValue(habit.currentStreak, weekly)}`}
                >
                  <Flame
                    aria-hidden
                    className={cn(
                      'size-3.5 shrink-0',
                      habit.currentStreak > 0 ? 'text-streak' : 'text-muted-foreground',
                    )}
                  />
                  {formatStreakValue(habit.currentStreak, weekly)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
