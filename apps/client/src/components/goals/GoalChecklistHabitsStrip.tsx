import { Repeat } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatGoalHabitRecurrence, formatHabitTime } from '@/lib/goal-checklist';
import { COMPACT_CHIP_CLASS } from '@/lib/goal-icons';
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
    <div className={cn(className)}>
      <p className="mb-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <ul aria-label={title}>
        {habits.map(habit => {
          const habitRate = rate(habit.completed, habit.expected);
          const weekly = habit.weeklyTarget !== null;
          const recurrence = formatGoalHabitRecurrence(habit);
          const formattedTime = formatHabitTime(habit.startTime);

          return (
            <li
              key={habit.id}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1 text-xs"
            >
              <Badge
                variant="property"
                className={cn(
                  COMPACT_CHIP_CLASS,
                  'border-primary/40 text-primary [&_svg]:!text-primary',
                )}
              >
                <Repeat aria-hidden />
                Hábito
              </Badge>
              <span className="min-w-28 flex-1 truncate text-sm text-foreground" title={habit.name}>
                {habit.name}
              </span>
              <span className="text-muted-foreground">{recurrence}</span>
              {formattedTime && (
                <span className="tabular-nums text-muted-foreground">{formattedTime}</span>
              )}
              <span className="tabular-nums text-muted-foreground">
                {formatRate(habitRate)} · {habit.completed} de {habit.expected} · sequência{' '}
                {formatStreakValue(habit.currentStreak, weekly)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
