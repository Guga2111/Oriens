import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { isActiveGoalStatus } from '@/lib/goal-icons';
import {
  filterAttentionByGoals,
  filterConsistencyByGoals,
} from '@/lib/goal-summary';
import type { GoalSummaryResponse, GoalTreeNode } from '@/types/goals';
import {
  GoalConsistencySection,
  GoalPresentationCard,
  GoalUpcomingMilestonesSection,
} from './GoalSummaryCards';
import { GoalAttentionCard, GoalWeeklyPulseCard } from './GoalSummarySidebar';

export interface GoalSummaryProps {
  goals: GoalTreeNode[];
  allGoalsCount: number;
  focusedGoal: GoalTreeNode | null;
  hasExplicitStatusFilter?: boolean;
  summary: GoalSummaryResponse;
  today: string;
  onClearGoalFilter?: () => void;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
  onAddMilestone?: (goal: GoalTreeNode) => void;
}

export function GoalSummarySkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      role="status"
      aria-label="Carregando resumo de metas"
    >
      <div className="space-y-4 lg:col-span-8">
        <div className="flex items-baseline justify-between gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-28" />
        </div>
        {[0, 1].map(item => (
          <div key={item} className="flex items-start gap-4 rounded-lg border bg-card p-4">
            <Skeleton className="size-14 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-3 w-72 max-w-full" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
          </div>
        ))}
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}

export function GoalSummary({
  goals,
  allGoalsCount,
  focusedGoal,
  hasExplicitStatusFilter = false,
  summary,
  today,
  onClearGoalFilter,
  onOpenGoalDetail,
  onAddMilestone,
}: GoalSummaryProps) {
  const activeGoals = goals.filter(goal => isActiveGoalStatus(goal.status));
  const concludedCount = goals.filter(goal => goal.status === 'CONCLUDED').length;
  const presentationGoals = focusedGoal
    ? [focusedGoal]
    : hasExplicitStatusFilter
      ? goals
      : activeGoals;

  const consistencyTargetGoals = focusedGoal ? [focusedGoal] : presentationGoals;
  const visibleConsistency = filterConsistencyByGoals(summary.consistency, consistencyTargetGoals);
  const visibleAttention = focusedGoal
    ? summary.attention
    : filterAttentionByGoals(summary.attention, goals);

  const scopedGoals = focusedGoal ? [focusedGoal] : goals;
  const activeHabitsCount = scopedGoals.reduce((sum, goal) => sum + goal.linkedHabitsCount, 0);

  const handleOpenAttention = (goalId: number, milestoneId: number | null) => {
    const target = goals.find(goal => goal.id === goalId) ?? focusedGoal;
    if (target) {
      onOpenGoalDetail(target, milestoneId);
    }
  };

  const handleSelectConsistencyGoal = (goalId: number) => {
    const target = goals.find(goal => goal.id === goalId);
    if (target) {
      onOpenGoalDetail(target, null);
    }
  };

  const activeCountLabel = `${activeGoals.length} ${activeGoals.length === 1 ? 'ativa' : 'ativas'}`;
  const concludedCountLabel = `${concludedCount} ${concludedCount === 1 ? 'concluída' : 'concluídas'}`;

  return (
    <div
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      aria-label={focusedGoal ? `Resumo da meta ${focusedGoal.title}` : 'Resumo de metas'}
    >
      <div className="space-y-4 lg:col-span-8">
        <section aria-label="Metas em foco" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {focusedGoal ? 'Resumo da meta' : 'Metas em foco'}
            </h2>
            {focusedGoal && onClearGoalFilter ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs font-medium max-md:min-h-0 max-md:min-w-0"
                onClick={onClearGoalFilter}
              >
                Ver todas as metas ({allGoalsCount})
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {activeCountLabel} · {concludedCountLabel}
              </span>
            )}
          </div>

          {presentationGoals.length > 0 ? (
            <div className="space-y-3">
              {presentationGoals.map(goal => (
                <GoalPresentationCard
                  key={goal.id}
                  goal={goal}
                  today={today}
                  onOpen={target => onOpenGoalDetail(target, null)}
                />
              ))}
            </div>
          ) : (
            <Card className="p-4 text-sm text-muted-foreground">
              Nenhuma meta ativa em foco no momento.
            </Card>
          )}
        </section>

        {focusedGoal ? (
          <GoalUpcomingMilestonesSection
            goal={focusedGoal}
            today={today}
            onOpenMilestone={(goal, milestoneId) => onOpenGoalDetail(goal, milestoneId)}
            onAddMilestone={onAddMilestone}
          />
        ) : (
          <GoalConsistencySection
            items={visibleConsistency}
            windowDays={summary.windowDays}
            onSelectGoal={handleSelectConsistencyGoal}
          />
        )}
      </div>

      <div className="space-y-4 lg:col-span-4">
        <GoalWeeklyPulseCard
          pulse={summary.weeklyPulse}
          scopedToGoal={Boolean(focusedGoal)}
          activeHabitsCount={activeHabitsCount}
          scopedMilestonesTotal={focusedGoal?.nonCancelledMilestones}
        />
        <GoalAttentionCard
          items={visibleAttention}
          today={today}
          attentionDays={summary.attentionDays}
          onOpenAttention={handleOpenAttention}
        />
      </div>
    </div>
  );
}
