import {
  Archive,
  ArchiveRestore,
  Check,
  Circle,
  CircleDashed,
  Clock,
  Flag,
  Minus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

/** Compact property chip scale matching `TaskProperties.tsx` (`h-6`, `px-2`, `text-xs`, `size-3` icons). */
const COMPACT_CHIP = 'h-6 flex-none gap-1 bg-transparent px-2 text-xs [&_svg]:size-3';

const DAY_CELL_META: Record<HabitState, { icon: typeof Check; className: string }> = {
  DONE: { icon: Check, className: 'bg-state-completed/20 text-foreground' },
  MISSED: { icon: X, className: 'border border-negative text-negative' },
  OFF: { icon: Minus, className: 'bg-muted text-muted-foreground' },
  OPTIONAL: { icon: CircleDashed, className: 'border border-dashed border-border text-muted-foreground' },
  PENDING: { icon: Circle, className: 'border border-primary text-primary' },
  PAUSED: { icon: Pause, className: 'border border-dashed border-border bg-muted/40 text-muted-foreground' },
  OUTSIDE: { icon: Minus, className: 'bg-muted/40 text-muted-foreground/50' },
};

const LEGEND_STATES: ReadonlyArray<{ state: HabitState; label: string }> = [
  { state: 'DONE', label: 'feito' },
  { state: 'MISSED', label: 'falta' },
  { state: 'OFF', label: 'sem previsão' },
  { state: 'OPTIONAL', label: 'dia livre' },
  { state: 'PENDING', label: 'hoje, pendente' },
];

export function HabitHistoryLegend() {
  return (
    <ul
      aria-label="Legenda do histórico"
      className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      {LEGEND_STATES.map(({ state, label }) => {
        const { icon: Icon, className } = DAY_CELL_META[state];
        return (
          <li key={state} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('flex size-4 items-center justify-center rounded', className)}>
              <Icon className="size-3" />
            </span>
            {label}
          </li>
        );
      })}
    </ul>
  );
}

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
  onUnarchive: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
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
  const { icon: Icon, className } = DAY_CELL_META[day.state];
  const baseCell = cn('flex size-6 shrink-0 items-center justify-center rounded transition-colors', className);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {executable ? (
          // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: compact 14-day history strip cell sized uniformly with static cells; Button's ghost hover, max-md:min-h-10 and [&_svg]:size-4 conflict with state tokens
          <button
            type="button"
            className={cn(
              baseCell,
              'cursor-pointer hover:ring-1 hover:ring-inset hover:ring-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
            )}
            aria-label={fullLabel}
            aria-pressed={day.state === 'DONE'}
            disabled={pending}
            onClick={() => onToggle(habit, day.date, day.state !== 'DONE')}
          >
            <Icon aria-hidden className="size-3" />
          </button>
        ) : (
          <span role="img" aria-label={fullLabel} className={baseCell}>
            <Icon aria-hidden className="size-3" />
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

function HabitCardMenu({
  habit,
  isArchived,
  activePauseStart,
  pending,
  onEdit,
  onPause,
  onResume,
  onArchive,
  onUnarchive,
  onDelete,
}: {
  habit: Habit;
  isArchived: boolean;
  activePauseStart?: string;
  pending: boolean;
  onEdit: (habit: Habit) => void;
  onPause: (habit: Habit) => void;
  onResume: (habit: Habit, startDate: string) => void;
  onArchive: (habit: Habit) => void;
  onUnarchive: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          aria-label={`Ações de ${habit.name}`}
          disabled={pending}
        >
          <MoreHorizontal aria-hidden className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-sm:[&_[role=menuitem]]:min-h-11">
        {isArchived ? (
          <>
            <DropdownMenuItem onSelect={() => onUnarchive(habit)}>
              <ArchiveRestore aria-hidden className="mr-2 size-4" />
              Desarquivar
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onDelete(habit)}
            >
              <Trash2 aria-hidden className="mr-2 size-4" />
              Excluir
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => onEdit(habit)}>
              <Pencil aria-hidden className="mr-2 size-4" />
              Editar
            </DropdownMenuItem>
            {activePauseStart ? (
              <DropdownMenuItem onSelect={() => onResume(habit, activePauseStart)}>
                <Play aria-hidden className="mr-2 size-4" />
                Retomar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => onPause(habit)}>
                <Pause aria-hidden className="mr-2 size-4" />
                Pausar
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => onArchive(habit)}>
              <Archive aria-hidden className="mr-2 size-4" />
              Arquivar
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onDelete(habit)}
            >
              <Trash2 aria-hidden className="mr-2 size-4" />
              Excluir
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function habitContextLabel(habit: Habit): string {
  if (!habit.goal) return 'Hábito independente';
  if (habit.milestone) return `${habit.goal.title} › ${habit.milestone.title}`;
  return habit.goal.title;
}

/**
 * Card de hábito da página /habits (direção visual C · Agrupado por propósito).
 * Exibe chips compactos, consistência de 4 semanas, faixa histórica interativa
 * de 14 dias e rodapé compacto de sequência em linha única.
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
  onUnarchive,
  onDelete,
}: HabitCardProps) {
  const schedule = latestSchedule(habit);
  const weekly = isWeeklyHabit(habit);
  const activePause = findActivePause(habit, today);
  const upcomingPause = !activePause ? findUpcomingPause(habit, today) : undefined;
  const activeTime = habit.startTime?.slice(0, 5);
  const consistency = rate(habit.completed, habit.expected);
  const recentDays = habit.days.slice(-14);
  const recentWeeks = [recentDays.slice(0, -7), recentDays.slice(-7)];
  const isArchived = habit.archivedOn !== null;
  const contextLabel = habitContextLabel(habit);

  return (
    <Card
      id={`habit-card-${habit.id}`}
      tabIndex={-1}
      className={cn(
        'transition-shadow focus:outline-none focus:ring-2 focus:ring-ring',
        highlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
      )}
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="truncate text-sm font-semibold text-foreground" title={habit.name}>
              {habit.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="property" className={COMPACT_CHIP}>
                <Repeat aria-hidden />
                {formatFrequencyChip(schedule)}
              </Badge>
              {activeTime && (
                <Badge
                  variant="property"
                  className={cn(COMPACT_CHIP, 'tabular-nums')}
                  title={`Horário ${activeTime}`}
                >
                  <Clock aria-hidden />
                  {activeTime}
                </Badge>
              )}
              <Badge variant="property" className={COMPACT_CHIP} title={contextLabel}>
                <Flag aria-hidden />
                <span className="max-w-48 truncate">{contextLabel}</span>
              </Badge>
              {activePause && (
                <Badge variant="property" className={cn(COMPACT_CHIP, 'border-dashed text-muted-foreground')}>
                  <Pause aria-hidden />
                  Pausado até {shortDate(activePause.endDate)}
                </Badge>
              )}
              {upcomingPause && !isArchived && (
                <Badge variant="property" className={cn(COMPACT_CHIP, 'border-dashed text-muted-foreground')}>
                  Pausa agendada: {shortDate(upcomingPause.startDate)}
                </Badge>
              )}
              {isArchived && (
                <Badge variant="property" className={cn(COMPACT_CHIP, 'text-muted-foreground')}>
                  <Archive aria-hidden />
                  Arquivado ({shortDate(habit.archivedOn!)})
                </Badge>
              )}
            </div>
          </div>

          <HabitCardMenu
            habit={habit}
            isArchived={isArchived}
            activePauseStart={activePause?.startDate}
            pending={pending}
            onEdit={onEdit}
            onPause={onPause}
            onResume={onResume}
            onArchive={onArchive}
            onUnarchive={onUnarchive}
            onDelete={onDelete}
          />
        </div>

        <div data-tour={tourAnchor ? 'habit-streak' : undefined} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-muted-foreground">
              Consistência 4 sem. · {habit.completed} de {habit.expected}
            </span>
            <span className="font-medium text-foreground">{formatRate(consistency)}</span>
          </div>
          <Progress
            value={consistency ?? 0}
            className="h-1.5 bg-muted"
            aria-label={`Consistência de ${habit.name} nas últimas 4 semanas: ${formatRate(consistency)}`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div
            data-tour={tourAnchor ? 'habit-strip' : undefined}
            role="group"
            aria-label={`Histórico de 14 dias de ${habit.name}`}
            className="flex flex-wrap gap-0.5 py-0.5"
          >
            {/* Fourteen 24 px targets do not fit a narrow card in one line: the strip breaks between the two weeks. */}
            {recentWeeks.map((week, index) => (
              <div key={index} className="flex gap-0.5">
                {week.map(day => (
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
            ))}
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">
            Seq. {formatStreakValue(habit.currentStreak, weekly)} · Maior {formatStreakValue(habit.longestStreak, weekly)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
