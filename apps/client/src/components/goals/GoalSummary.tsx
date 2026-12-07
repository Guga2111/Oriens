import { Skeleton } from '@/components/ui/skeleton';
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
  focusedGoal: GoalTreeNode | null;
  summary: GoalSummaryResponse;
  today: string;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
  onAddMilestone?: (goal: GoalTreeNode) => void;
}

export function GoalSummarySkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      role="status"
      aria-label="Carregando resumo de metas"
    >
      <div className="space-y-5 lg:col-span-8">
        {[0, 1].map(item => (
          <div key={item} className="space-y-3 rounded-lg border bg-card p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-1 items-center gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-72 max-w-full" />
                </div>
              </div>
              <Skeleton className="size-12 rounded-full" />
            </div>
            <Skeleton className="h-6 w-full" />
          </div>
        ))}
        <div className="space-y-3 rounded-lg border bg-card p-5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>

      <div className="space-y-5 lg:col-span-4">
        <div className="space-y-4 rounded-lg border bg-card p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mx-auto size-32 rounded-full" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
        <div className="space-y-3 rounded-lg border bg-card p-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    </div>
  );
}

export function GoalSummary({
  goals,
  focusedGoal,
  summary,
  today,
  onOpenGoalDetail,
  onAddMilestone,
}: GoalSummaryProps) {
  const presentationGoals = focusedGoal ? [focusedGoal] : goals;
  const visibleConsistency = filterConsistencyByGoals(summary.consistency, goals);
  const visibleAttention = focusedGoal
    ? summary.attention
    : filterAttentionByGoals(summary.attention, goals);

  const handleOpenAttention = (goalId: number, milestoneId: number | null) => {
    const target = goals.find(goal => goal.id === goalId) ?? focusedGoal;
    if (target) {
      onOpenGoalDetail(target, milestoneId);
    }
  };

  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      aria-label={focusedGoal ? `Resumo da meta ${focusedGoal.title}` : 'Resumo de metas'}
    >
      <div className="space-y-5 lg:col-span-8">
        <section aria-label="Metas em destaque" className="space-y-4">
          {presentationGoals.map(goal => (
            <GoalPresentationCard
              key={goal.id}
              goal={goal}
              today={today}
              onOpen={target => onOpenGoalDetail(target, null)}
            />
          ))}
        </section>

        {focusedGoal ? (
          <GoalUpcomingMilestonesSection
            goal={focusedGoal}
            today={today}
            onOpenMilestone={(goal, milestoneId) => onOpenGoalDetail(goal, milestoneId)}
            onAddMilestone={onAddMilestone}
          />
        ) : (
          <GoalConsistencySection items={visibleConsistency} windowDays={summary.windowDays} />
        )}
      </div>

      <div className="space-y-5 lg:col-span-4">
        <GoalWeeklyPulseCard pulse={summary.weeklyPulse} scopedToGoal={Boolean(focusedGoal)} />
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
