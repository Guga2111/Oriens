import { Archive, Check, Clock, Flame, Pause, Pencil, Play, Repeat, Target, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  canToggleHabitDay,
  findActivePause,
  findUpcomingPause,
  formatFrequencyChip,
  formatStreakValue,
  HABIT_STATE_LABELS,
  isWeeklyHabit,
  latestSchedule,
} from '@/lib/habits';
import { formatRate, fullDate, rate, shortDate } from '@/lib/statistics';
import { cn } from '@/lib/utils';
import type { Habit, HabitDay, HabitState } from '@/types/statistics';

const chip =
  'inline-flex h-6 flex-none items-center gap-1 whitespace-nowrap rounded-md border border-border px-2 text-xs font-normal text-foreground [&_svg]:size-3 [&_svg]:shrink-0';

const DAY_CELL_STYLES: Record<HabitState, string> = {
  DONE: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
  PENDING: 'border-primary/70 bg-background text-primary hover:bg-primary/10',
  MISSED: 'border-border bg-muted text-muted-foreground hover:border-foreground/40',
  OPTIONAL: 'border-border bg-background text-muted-foreground hover:border-primary/50',
  OFF: 'border-transparent bg-muted/40 text-muted-foreground/60',
  PAUSED: 'border-dashed border-border bg-muted/30 text-muted-foreground',
  OUTSIDE: 'border-transparent bg-muted/20 text-muted-foreground/40',
};

interface HabitCardProps {
  habit: Habit;
  today: string;
  highlighted?: boolean;
  tourAnchor?: boolean;
  pending: boolean;
  onToggleDay: (habit: Habit, date: string, completed: boolean) => void;
  onEdit: (habit: Habit) => void;
  onPause: (habit: Habit) => void;
  onResume: (habit: Habit, startDate: string) => void;
  onArchive: (habit: Habit) => void;
}

function DaySymbol({ state, date }: { state: HabitState; date: string }) {
  if (state === 'DONE') return <Check aria-hidden className="size-3.5" />;
  if (state === 'PAUSED') return <Pause aria-hidden className="size-3" />;
  if (state === 'MISSED') return <span aria-hidden>−</span>;
  if (state === 'PENDING') return <span aria-hidden className="font-semibold">·</span>;
  return <span aria-hidden className="text-2xs tabular-nums">{date.slice(8)}</span>;
}

function HabitDayCell({
  habit,
  day,
  today,
  pending,
  onToggle,
}: {
  habit: Habit;
  day: HabitDay;
  today: string;
  pending: boolean;
  onToggle: (habit: Habit, date: string, completed: boolean) => void;
}) {
  const executable = canToggleHabitDay(day.state, day.date, today, habit.archivedOn);
  const stateLabel = HABIT_STATE_LABELS[day.state];
  const actionHint = executable
    ? day.state === 'DONE'
      ? 'Clique para desmarcar.'
      : 'Clique para marcar como realizado.'
    : '';
  const fullLabel = `${habit.name}, ${fullDate(day.date)}: ${stateLabel}.${actionHint ? ` ${actionHint}` : ''}`;
  const isToday = day.date === today;
  const cellClasses = cn(
    'flex h-9 w-full flex-col items-center justify-center rounded-md border text-xs transition-colors sm:h-8',
    DAY_CELL_STYLES[day.state],
    isToday && 'ring-1 ring-ring ring-offset-1 ring-offset-card',
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {executable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              cellClasses,
              'p-0 font-normal disabled:opacity-60 max-md:min-h-0 max-md:min-w-0',
            )}
            aria-label={fullLabel}
            aria-pressed={day.state === 'DONE'}
            disabled={pending}
            onClick={() => onToggle(habit, day.date, day.state !== 'DONE')}
          >
            <DaySymbol state={day.state} date={day.date} />
          </Button>
        ) : (
          <span role="img" aria-label={fullLabel} className={cellClasses}>
            <DaySymbol state={day.state} date={day.date} />
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs">
        <p className="font-medium">{fullDate(day.date)}</p>
        <p className="text-muted-foreground">
          {stateLabel}
          {actionHint ? ` · ${actionHint}` : ''}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

function HabitGoalChip({ habit }: { habit: Habit }) {
  if (!habit.goal) return null;
  const label = habit.milestone
    ? `${habit.goal.title} · Marco ${habit.milestone.title}`
    : `Meta ${habit.goal.title}`;
  const title = habit.milestone
    ? `Meta ${habit.goal.title} · Marco ${habit.milestone.title}`
    : `Meta ${habit.goal.title}`;
  return (
    <span className={cn(chip, 'max-w-full')} title={title}>
      <Target aria-hidden className="text-muted-foreground" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/**
 * Card de hábito da página /habits (direção visual C · Agrupado por propósito).
 * Exibe chips compactos, consistência de 4 semanas, sequência atual/maior e faixa
 * histórica interativa de 14 dias.
 */
export function HabitCard({
  habit,
  today,
  highlighted = false,
  tourAnchor = false,
  pending,
  onToggleDay,
  onEdit,
  onPause,
  onResume,
  onArchive,
}: HabitCardProps) {
  const schedule = latestSchedule(habit);
  const weekly = isWeeklyHabit(habit);
  const activePause = findActivePause(habit, today);
  const upcomingPause = !activePause ? findUpcomingPause(habit, today) : undefined;
  const activeTime = habit.startTime?.slice(0, 5);
  const consistency = rate(habit.completed, habit.expected);
  const recentDays = habit.days.slice(-14);
  const isArchived = habit.archivedOn !== null;

  return (
    <Card
      id={`habit-card-${habit.id}`}
      tabIndex={-1}
      className={cn(
        'flex flex-col justify-between transition-shadow focus:outline-none focus:ring-2 focus:ring-ring',
        highlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
      )}
    >
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <h3 className="truncate text-base font-medium text-foreground" title={habit.name}>
              {habit.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={chip}>
                <Repeat aria-hidden className="text-muted-foreground" />
                {formatFrequencyChip(schedule)}
              </span>
              <HabitGoalChip habit={habit} />
              {activeTime && (
                <span className={cn(chip, 'tabular-nums')} title={`Horário ${activeTime}`}>
                  <Clock aria-hidden className="text-muted-foreground" />
                  {activeTime}
                </span>
              )}
              {activePause && (
                <span className={cn(chip, 'border-dashed text-muted-foreground')}>
                  <Pause aria-hidden />
                  Pausado até {shortDate(activePause.endDate)}
                </span>
              )}
              {upcomingPause && !isArchived && (
                <span className={cn(chip, 'border-dashed text-muted-foreground')}>
                  Pausa agendada: {shortDate(upcomingPause.startDate)}
                </span>
              )}
              {isArchived && (
                <span className={cn(chip, 'text-muted-foreground')}>
                  <Archive aria-hidden />
                  Arquivado ({shortDate(habit.archivedOn!)})
                </span>
              )}
            </div>
          </div>

          {!isArchived && (
            <div className="flex shrink-0 items-center gap-1">
              {activePause ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  disabled={pending}
                  onClick={() => onResume(habit, activePause.startDate)}
                >
                  <Play aria-hidden className="size-3" />
                  Retomar
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`Pausar ${habit.name}`}
                  disabled={pending}
                  onClick={() => onPause(habit)}
                >
                  <Pause aria-hidden className="size-3.5" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Editar ${habit.name}`}
                disabled={pending}
                onClick={() => onEdit(habit)}
              >
                <Pencil aria-hidden className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive"
                aria-label={`Arquivar ${habit.name}`}
                disabled={pending}
                onClick={() => onArchive(habit)}
              >
                <Archive aria-hidden className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        <div
          data-tour={tourAnchor ? 'habit-streak' : undefined}
          className="grid grid-cols-1 gap-3 rounded-md bg-muted/40 p-3 sm:grid-cols-2"
        >
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Consistência · 4 semanas</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatRate(consistency)}
                <span className="ml-1 font-normal text-muted-foreground">
                  ({habit.completed}/{habit.expected})
                </span>
              </span>
            </div>
            <Progress
              value={consistency ?? 0}
              className="h-1.5"
              aria-label={`Consistência de ${habit.name} nas últimas 4 semanas: ${formatRate(consistency)}`}
            />
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <div className="flex items-center gap-1.5">
              <Flame
                aria-hidden
                className={cn(
                  'size-4 shrink-0',
                  habit.currentStreak > 0 ? 'text-streak' : 'text-muted-foreground',
                )}
              />
              <div className="leading-tight">
                <p className="text-2xs text-muted-foreground">Sequência atual</p>
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {formatStreakValue(habit.currentStreak, weekly)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Trophy aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <div className="leading-tight">
                <p className="text-2xs text-muted-foreground">Maior</p>
                <p className="text-sm font-medium text-muted-foreground tabular-nums">
                  {formatStreakValue(habit.longestStreak, weekly)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div data-tour={tourAnchor ? 'habit-strip' : undefined} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Últimos 14 dias</span>
            {recentDays.length > 0 && (
              <span className="tabular-nums">
                {shortDate(recentDays[0].date).slice(0, 5)} – {shortDate(recentDays[recentDays.length - 1].date).slice(0, 5)}
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label={`Histórico de 14 dias de ${habit.name}`}
            className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(14,minmax(0,1fr))]"
          >
            {recentDays.map(day => (
              <HabitDayCell
                key={day.date}
                habit={habit}
                day={day}
                today={today}
                pending={pending}
                onToggle={onToggleDay}
              />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
