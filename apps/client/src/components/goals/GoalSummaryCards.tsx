import { AlertTriangle, Briefcase, CalendarDays, CheckCircle2, Flag, Info, Plus } from 'lucide-react';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  COMPACT_CHIP_CLASS,
  formatGoalDeadline,
  formatGoalPeriod,
  formatGoalTimeRemaining,
  goalProgressPercent,
  goalStatusDotClass,
  goalStatusLabel,
  OVERDUE_BADGE_CLASS,
  resolveGoalIcon,
} from '@/lib/goal-icons';
import {
  formatShortDate,
  formatSummaryProgress,
  milestoneTaskSegments,
  rateToPercent,
  segmentedConsistencyBlocks,
  selectUpcomingMilestones,
} from '@/lib/goal-summary';
import { cn } from '@/lib/utils';
import type { GoalConsistencyItem, GoalTreeNode } from '@/types/goals';

/** Compact circular progress pie matching the approved Editorial card and Checklist row. */
export function MiniProgressPie({ percent }: { percent: number | null }) {
  const safePercent = percent ?? 0;
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="!size-3.5 shrink-0">
      <circle
        cx="8"
        cy="8"
        r="6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="opacity-70"
      />
      {safePercent > 0 && (
        <circle
          cx="8"
          cy="8"
          r="3.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="6.5"
          pathLength="100"
          strokeDasharray={`${safePercent} 100`}
          transform="rotate(-90 8 8)"
          className={safePercent >= 100 ? 'text-state-completed' : 'text-foreground'}
        />
      )}
    </svg>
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
  const pct = progress !== null ? progress : goal.status === 'CONCLUDED' ? 100 : null;
  const remaining = formatGoalTimeRemaining(goal.dueDate, goal.status, today);
  const overdue = remaining.overdue;

  return (
    <Card className="overflow-hidden transition-colors hover:bg-accent/40">
      <CardContent className="p-0">
        <Button
          type="button"
          variant="ghost"
          onClick={() => onOpen(goal)}
          aria-label={`Abrir detalhes da meta ${goal.title}`}
          className="flex h-auto w-full items-start justify-start gap-4 whitespace-normal rounded-none p-4 text-left font-normal hover:bg-transparent"
        >
          <span className="relative flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <GoalIcon aria-hidden className="!size-6 stroke-[1.75]" />
            <span
              aria-hidden
              className={cn(
                'absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card',
                goalStatusDotClass(goal.status, overdue),
              )}
            />
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className="min-w-0 truncate text-base font-semibold tracking-tight text-foreground"
                title={goal.title}
              >
                {goal.title}
              </h3>
              <div className="flex shrink-0 items-center gap-1.5">
                <Badge variant="property" className={COMPACT_CHIP_CLASS}>
                  <ObjectiveStatusIcon status={goal.status} />
                  <span>{goalStatusLabel(goal.status)}</span>
                </Badge>
                {overdue && (
                  <Badge variant="property" className={OVERDUE_BADGE_CLASS}>
                    <AlertTriangle aria-hidden />
                    Atrasada
                  </Badge>
                )}
              </div>
            </div>

            {goal.description && (
              <p className="line-clamp-2 text-sm text-muted-foreground">{goal.description}</p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-muted-foreground">
              {goal.category && (
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase aria-hidden className="!size-3.5 shrink-0" />
                  {goal.category}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <CalendarDays aria-hidden className="!size-3.5 shrink-0" />
                {formatGoalPeriod(goal.startDate, goal.dueDate, true)}
              </span>
              <span
                className={cn('inline-flex items-center gap-1.5 tabular-nums', overdue && 'text-negative')}
              >
                <Flag aria-hidden className="!size-3.5 shrink-0" />
                {remaining.label}
              </span>
              <span
                className="inline-flex items-center gap-1.5 tabular-nums"
                aria-label={
                  pct !== null
                    ? `Progresso de ${goal.title}: ${pct}% (${goal.completedMilestones}/${goal.nonCancelledMilestones} marcos)`
                    : `Progresso de ${goal.title}: sem marcos`
                }
              >
                <MiniProgressPie percent={pct} />
                {pct !== null ? `${pct}%` : 'Sem marcos'}
              </span>
            </div>
          </div>
        </Button>

        {pct !== null && (
          <div className="h-1 w-full bg-muted" aria-hidden="true">
            <div
              className={cn(
                'h-full transition-[width] duration-300',
                overdue ? 'bg-negative' : pct >= 100 ? 'bg-state-completed' : 'bg-primary',
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function GoalConsistencySection({
  items,
  windowDays,
  onSelectGoal,
}: {
  items: GoalConsistencyItem[];
  windowDays: number;
  onSelectGoal?: (goalId: number) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 p-4 pb-3">
        <div className="flex items-center gap-1.5">
          <CardTitle className="text-sm font-medium">
            Consistência · {windowDays} dias
          </CardTitle>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6 text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
                aria-label="Sobre consistência de hábitos"
              >
                <Info aria-hidden className="!size-3.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-1.5 text-xs leading-relaxed">
              <p className="font-medium text-foreground">
                Consistência de hábitos nunca altera o progresso da meta.
              </p>
              <p className="text-muted-foreground">
                Calculada como Σ cumpridos ÷ Σ previstos dos hábitos ativos ligados à meta nos
                últimos {windowDays} dias. O progresso da meta depende apenas dos marcos concluídos.
              </p>
            </PopoverContent>
          </Popover>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5 p-4 pt-0">
        {items.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">
            Nenhum hábito ativo ligado às metas exibidas.
          </p>
        ) : (
          <ul className="space-y-1" aria-label={`Consistência de hábitos em ${windowDays} dias`}>
            {items.map(item => {
              const GoalIcon = resolveGoalIcon(item.icon);
              const blocks = segmentedConsistencyBlocks(item.rate, 10);
              const percent = rateToPercent(item.rate);
              const percentText = percent !== null ? `${percent}%` : '—';
              const fractionText =
                item.expected > 0 ? `${item.completed}/${item.expected}` : 'sem previstos';

              return (
                <li key={item.goalId}>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onSelectGoal?.(item.goalId)}
                    aria-label={`Abrir detalhes da meta ${item.title}: consistência ${percentText}`}
                    className="-mx-2 flex h-auto w-[calc(100%+1rem)] items-center justify-start gap-3 rounded-lg px-2 py-1.5 text-left font-normal hover:bg-accent/40"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <GoalIcon aria-hidden className="!size-4" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="truncate text-sm font-medium text-foreground"
                          title={item.title}
                        >
                          {item.title}
                        </span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                          {percent === null ? (
                            <span className="font-normal text-muted-foreground">—</span>
                          ) : (
                            percentText
                          )}
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label={`Consistência de ${item.title}: ${percentText} (${fractionText})`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent ?? 0}
                        className="flex items-center gap-1"
                      >
                        {Array.from({ length: blocks.total }, (_, index) => (
                          <span
                            key={index}
                            className={cn(
                              'h-1.5 flex-1 rounded-sm transition-colors',
                              percent === null
                                ? 'bg-muted'
                                : index < blocks.filled
                                  ? 'bg-primary'
                                  : 'bg-muted-foreground/20',
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  </Button>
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
      <CardHeader className="flex-row items-center justify-between space-y-0 p-4 pb-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-medium">Próximos marcos</CardTitle>
          {upcoming.length > 0 && (
            <span className="text-xs tabular-nums text-muted-foreground">{upcoming.length}</span>
          )}
        </div>
        {onAddMilestone && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onAddMilestone(goal)}
            className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
          >
            <Plus aria-hidden className="!size-3" />
            Novo marco
          </Button>
        )}
      </CardHeader>

      <CardContent className="p-4 pt-0">
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-dashed bg-muted/20 px-4 py-6 text-center">
            {allConcluded ? (
              <>
                <CheckCircle2 aria-hidden className="size-5 text-state-completed" />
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
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            aria-label={`Próximos marcos de ${goal.title}`}
          >
            {upcoming.map(milestone => {
              const deadline = formatGoalDeadline(milestone.dueDate, milestone.status, today);
              const dueShort = formatShortDate(milestone.dueDate, true);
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
                8,
              );

              return (
                <Button
                  key={milestone.id}
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenMilestone(goal, milestone.id)}
                  aria-label={`Abrir marco ${milestone.title}`}
                  className="flex h-auto w-full flex-col items-stretch justify-between gap-2.5 whitespace-normal rounded-lg border bg-muted/20 p-3 text-left font-normal transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <ObjectiveStatusIcon status={milestone.status} />
                      <span
                        className="truncate text-sm font-medium text-foreground"
                        title={milestone.title}
                      >
                        {milestone.title}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-2xs tabular-nums text-muted-foreground">
                      <CalendarDays aria-hidden className="!size-3" />
                      {dueShort ?? '—'}
                    </span>
                  </div>

                  {deadline?.overdue && (
                    <div>
                      <Badge variant="property" className={OVERDUE_BADGE_CLASS}>
                        <AlertTriangle aria-hidden />
                        {deadline.label}
                      </Badge>
                    </div>
                  )}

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
                            'h-1.5 flex-1 rounded-full transition-colors',
                            index < segments.filled
                              ? 'bg-state-completed'
                              : 'bg-muted-foreground/20',
                          )}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-1" aria-hidden="true">
                      {[0, 1, 2, 3].map(index => (
                        <span key={index} className="h-1.5 flex-1 rounded-full bg-muted-foreground/20" />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                    <span>{milestone.nonCancelledTasks > 0 ? progressText : 'Sem tarefas'}</span>
                    <span className="font-medium text-foreground">
                      {percent !== null ? `${percent}%` : '—'}
                    </span>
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
