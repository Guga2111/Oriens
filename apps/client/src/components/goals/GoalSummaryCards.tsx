import { AlertTriangle, CalendarDays, CheckCircle2, Info, Plus, Repeat } from 'lucide-react';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  formatGoalDeadline,
  formatGoalPeriod,
  goalProgressPercent,
  goalStatusDotClass,
  goalStatusLabel,
  OVERDUE_BADGE_CLASS,
  resolveGoalIcon,
} from '@/lib/goal-icons';
import {
  formatSummaryProgress,
  milestoneTaskSegments,
  rateToPercent,
  segmentedConsistencyBlocks,
  selectUpcomingMilestones,
} from '@/lib/goal-summary';
import { cn } from '@/lib/utils';
import type { GoalConsistencyItem, GoalTreeNode } from '@/types/goals';

function GoalProgressRing({
  percent,
  label,
}: {
  percent: number | null;
  label: string;
}) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const safePercent = percent ?? 0;
  const dashOffset = circumference * (1 - safePercent / 100);
  const strokeClass = safePercent >= 100 && percent !== null ? 'stroke-positive' : 'stroke-primary';

  return (
    <div
      className="relative flex size-12 shrink-0 items-center justify-center"
      role="img"
      aria-label={label}
    >
      <svg data-ring="" viewBox="0 0 48 48" className="!size-12 -rotate-90" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={radius}
          strokeWidth="4"
          className="fill-none stroke-muted"
        />
        {percent !== null && (
          <circle
            cx="24"
            cy="24"
            r={radius}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={cn('fill-none transition-[stroke-dashoffset] duration-300', strokeClass)}
          />
        )}
      </svg>
      <span className="absolute text-2xs font-semibold tabular-nums text-foreground">
        {percent !== null ? `${percent}%` : '—'}
      </span>
    </div>
  );
}

export function GoalPresentationCard({
  goal,
  today,
  onOpen,
}: {
  goal: GoalTreeNode;
  today: string;
  onOpen: (goal: GoalTreeNode) => void;
}) {
  const GoalIcon = resolveGoalIcon(goal.icon);
  const progress = goalProgressPercent(goal.completedMilestones, goal.nonCancelledMilestones);
  const progressLabel = formatSummaryProgress(
    goal.completedMilestones,
    goal.nonCancelledMilestones,
    'marcos',
  );
  const deadline = formatGoalDeadline(goal.dueDate, goal.status, today);
  const overdue = Boolean(deadline?.overdue);
  const barWidth = progress ?? 0;

  return (
    <Card className="overflow-hidden transition-colors hover:border-primary/40">
      <Button
        type="button"
        variant="ghost"
        onClick={() => onOpen(goal)}
        aria-label={`Abrir detalhes da meta ${goal.title}`}
        className="flex h-auto w-full flex-col items-stretch justify-start rounded-none p-0 text-left font-normal hover:bg-transparent [&_svg[data-ring]]:size-12"
      >
        <div className="flex items-start justify-between gap-4 p-5 pb-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className="relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-foreground">
              <GoalIcon aria-hidden className="size-4" />
              <span
                aria-hidden
                className={cn(
                  'absolute -right-1 -top-1 size-2.5 rounded-full ring-2 ring-card',
                  goalStatusDotClass(goal.status, overdue),
                )}
              />
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold text-foreground" title={goal.title}>
                  {goal.title}
                </h2>
                <Badge variant="outline" className="h-5 shrink-0 gap-1 px-1.5 text-2xs font-normal">
                  <ObjectiveStatusIcon status={goal.status} />
                  <span>{goalStatusLabel(goal.status)}</span>
                </Badge>
              </div>

              {goal.description && (
                <p className="line-clamp-2 whitespace-normal text-sm text-muted-foreground">
                  {goal.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <GoalProgressRing
              percent={progress}
              label={`Progresso de ${goal.title}: ${progress !== null ? `${progress}% (${progressLabel})` : 'sem marcos'}`}
            />
            <span className="text-2xs tabular-nums text-muted-foreground">{progressLabel}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t bg-muted/20 px-5 py-2.5 text-xs text-muted-foreground">
          {goal.category && (
            <Badge variant="secondary" className="h-5 rounded-md px-1.5 text-2xs font-normal">
              {goal.category}
            </Badge>
          )}
          <span className="inline-flex items-center gap-1">
            <CalendarDays aria-hidden className="size-3.5" />
            {formatGoalPeriod(goal.startDate, goal.dueDate, true)}
          </span>
          {deadline && (
            <Badge
              variant={deadline.overdue ? 'property' : 'secondary'}
              className={
                deadline.overdue
                  ? OVERDUE_BADGE_CLASS
                  : 'h-5 rounded-md px-1.5 text-2xs font-normal'
              }
            >
              {deadline.label}
            </Badge>
          )}
        </div>

        <div className="h-1 w-full bg-muted" aria-hidden="true">
          <div
            className={cn(
              'h-full transition-[width] duration-300',
              progress === 100 ? 'bg-positive' : 'bg-primary',
            )}
            style={{ width: `${barWidth}%` }}
          />
        </div>
      </Button>
    </Card>
  );
}

export function GoalConsistencySection({
  items,
  windowDays,
}: {
  items: GoalConsistencyItem[];
  windowDays: number;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <Repeat aria-hidden className="size-4 text-muted-foreground" />
          <CardTitle className="text-sm font-semibold">
            Consistência · {windowDays} dias
          </CardTitle>
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground"
              aria-label="Sobre consistência de hábitos"
            >
              <Info aria-hidden className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 space-y-1.5 text-xs leading-relaxed">
            <p className="font-medium text-foreground">
              Consistência de hábitos nunca altera o progresso da meta.
            </p>
            <p className="text-muted-foreground">
              Calculada como Σ cumpridos ÷ Σ previstos dos hábitos ativos ligados à meta nos
              últimos {windowDays} dias. O progresso da meta depende apenas dos marcos concluídos.
            </p>
          </PopoverContent>
        </Popover>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        {items.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
            Nenhum hábito ativo ligado às metas exibidas.
          </p>
        ) : (
          <ul className="space-y-3" aria-label={`Consistência de hábitos em ${windowDays} dias`}>
            {items.map(item => {
              const GoalIcon = resolveGoalIcon(item.icon);
              const blocks = segmentedConsistencyBlocks(item.rate, 10);
              const percent = rateToPercent(item.rate);
              const percentText = percent !== null ? `${percent}%` : '—';
              const fractionText =
                item.expected > 0 ? `${item.completed}/${item.expected}` : 'sem previstos';

              return (
                <li
                  key={item.goalId}
                  className="flex flex-col gap-2 rounded-md border bg-muted/20 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:w-48 sm:shrink-0">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-card text-foreground">
                      <GoalIcon aria-hidden className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground" title={item.title}>
                        {item.title}
                      </p>
                      <p className="text-2xs tabular-nums text-muted-foreground">{fractionText}</p>
                    </div>
                  </div>

                  <div className="flex flex-1 items-center gap-3">
                    <div
                      role="progressbar"
                      aria-label={`Consistência de ${item.title}: ${percentText} (${fractionText})`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent ?? 0}
                      className="grid flex-1 grid-cols-10 gap-1"
                    >
                      {Array.from({ length: blocks.total }, (_, index) => (
                        <span
                          key={index}
                          className={cn(
                            'h-2.5 rounded-sm transition-colors',
                            index < blocks.filled ? 'bg-primary' : 'bg-muted',
                          )}
                        />
                      ))}
                    </div>
                    <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-foreground">
                      {percentText}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function GoalUpcomingMilestonesSection({
  goal,
  today,
  onOpenMilestone,
  onAddMilestone,
}: {
  goal: GoalTreeNode;
  today: string;
  onOpenMilestone: (goal: GoalTreeNode, milestoneId: number) => void;
  onAddMilestone?: (goal: GoalTreeNode) => void;
}) {
  const upcoming = selectUpcomingMilestones(goal.milestones);
  const allConcluded =
    goal.milestones.length > 0 &&
    upcoming.length === 0 &&
    goal.milestones.some(milestone => milestone.status === 'CONCLUDED');

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-semibold">Próximos marcos</CardTitle>
          <Badge variant="secondary" className="h-5 px-1.5 text-2xs tabular-nums font-normal">
            {upcoming.length}
          </Badge>
        </div>
        {onAddMilestone && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onAddMilestone(goal)}
            className="h-7 gap-1 px-2 text-xs"
          >
            <Plus aria-hidden className="size-3.5" />
            Novo marco
          </Button>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-dashed bg-muted/20 px-4 py-6 text-center">
            {allConcluded ? (
              <>
                <CheckCircle2 aria-hidden className="size-5 text-positive" />
                <p className="text-sm font-medium text-foreground">
                  Todos os marcos desta meta foram concluídos.
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhum marco ativo cadastrado para esta meta.
              </p>
            )}
          </div>
        ) : (
          <div
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            aria-label={`Próximos marcos de ${goal.title}`}
          >
            {upcoming.map(milestone => {
              const deadline = formatGoalDeadline(milestone.dueDate, milestone.status, today);
              const progressText = formatSummaryProgress(
                milestone.completedTasks,
                milestone.nonCancelledTasks,
                'tarefas',
              );
              const percent = goalProgressPercent(
                milestone.completedTasks,
                milestone.nonCancelledTasks,
              );
              const segments = milestoneTaskSegments(
                milestone.completedTasks,
                milestone.nonCancelledTasks,
              );

              return (
                <Button
                  key={milestone.id}
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenMilestone(goal, milestone.id)}
                  aria-label={`Abrir marco ${milestone.title}`}
                  className="flex h-auto w-full flex-col items-stretch justify-between gap-3 rounded-lg border bg-card p-3.5 text-left font-normal transition-colors hover:border-primary/40 hover:bg-muted/20"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <ObjectiveStatusIcon status={milestone.status} />
                        <span
                          className="truncate text-sm font-medium text-foreground"
                          title={milestone.title}
                        >
                          {milestone.title}
                        </span>
                      </span>
                      {milestone.outOfGoalRange && (
                        <AlertTriangle
                          aria-label="Fora do período da meta"
                          className="size-3.5 shrink-0 text-now"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                      <span>{goalStatusLabel(milestone.status)}</span>
                      {deadline && (
                        <Badge
                          variant={deadline.overdue ? 'property' : 'secondary'}
                          className={
                            deadline.overdue
                              ? OVERDUE_BADGE_CLASS
                              : 'h-4 rounded px-1.5 text-2xs font-normal'
                          }
                        >
                          {deadline.label}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-2xs tabular-nums">
                      <span className="text-muted-foreground">{progressText}</span>
                      <span className="font-medium text-foreground">
                        {percent !== null ? `${percent}%` : '—'}
                      </span>
                    </div>

                    {segments.total > 0 ? (
                      <div
                        role="progressbar"
                        aria-label={`Progresso de ${milestone.title}: ${progressText}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent ?? 0}
                        className="flex gap-1"
                      >
                        {Array.from({ length: segments.total }, (_, index) => (
                          <span
                            key={index}
                            className={cn(
                              'h-1.5 flex-1 rounded-sm',
                              index < segments.filled ? 'bg-primary' : 'bg-muted',
                            )}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="h-1.5 w-full rounded-sm bg-muted" aria-hidden="true" />
                    )}
                  </div>
                </Button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
