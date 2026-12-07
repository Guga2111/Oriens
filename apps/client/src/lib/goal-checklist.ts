import { isActiveGoalStatus } from '@/lib/goal-icons';
import { formatFrequencyChip } from '@/lib/habits';
import type { GoalHabitView, GoalTreeNode, MilestoneTreeNode } from '@/types/goals';

export type MilestoneRailState = 'concluded' | 'overdue' | 'in_progress' | 'neutral';

export function isMilestoneOverdue(
  milestone: Pick<MilestoneTreeNode, 'dueDate' | 'status'>,
  today: string,
): boolean {
  return Boolean(milestone.dueDate && isActiveGoalStatus(milestone.status) && milestone.dueDate < today);
}

export function milestoneRailState(
  milestone: Pick<MilestoneTreeNode, 'dueDate' | 'status'>,
  today: string,
): MilestoneRailState {
  if (milestone.status === 'CONCLUDED') return 'concluded';
  if (isMilestoneOverdue(milestone, today)) return 'overdue';
  if (milestone.status === 'ON_DOING') return 'in_progress';
  return 'neutral';
}

export function milestoneRailStateLabel(state: MilestoneRailState): string {
  switch (state) {
    case 'concluded':
      return 'Marco concluído';
    case 'overdue':
      return 'Marco atrasado';
    case 'in_progress':
      return 'Marco em andamento';
    default:
      return 'Marco pendente';
  }
}

/**
 * D6: Milestone status never changes automatically when tasks reach 100%.
 * This helper determines when to display the manual contextual "Concluir marco" banner.
 */
export function shouldShowConcludeMilestoneBanner(
  milestone: Pick<MilestoneTreeNode, 'completedTasks' | 'nonCancelledTasks' | 'status'>,
): boolean {
  return (
    milestone.nonCancelledTasks > 0 &&
    milestone.completedTasks >= milestone.nonCancelledTasks &&
    milestone.status !== 'CONCLUDED' &&
    milestone.status !== 'CANCELLED'
  );
}

export function countOpenMilestoneTasks(milestone: Pick<MilestoneTreeNode, 'tasks'>): number {
  return milestone.tasks.filter(task => task.status !== 'CONCLUDED' && task.status !== 'CANCELLED').length;
}

export function countOpenGoalMilestones(goal: Pick<GoalTreeNode, 'milestones'>): number {
  return goal.milestones.filter(ms => ms.status !== 'CONCLUDED' && ms.status !== 'CANCELLED').length;
}

export function formatChecklistProgress(
  completed: number,
  nonCancelled: number,
  unit: 'marcos' | 'tarefas',
): string {
  if (nonCancelled <= 0) return '—';
  const safeCompleted = Math.min(completed, nonCancelled);
  return `${safeCompleted}/${nonCancelled} ${unit}`;
}

export function formatGoalHabitRecurrence(
  habit: Pick<GoalHabitView, 'weekdays' | 'weeklyTarget' | 'startTime'>,
): string {
  return formatFrequencyChip({
    startDate: '',
    endDate: null,
    weekdays: habit.weekdays,
    weeklyTarget: habit.weeklyTarget,
    startTime: habit.startTime,
  });
}

export function formatHabitTime(startTime: string | null): string | null {
  if (!startTime) return null;
  return startTime.slice(0, 5);
}
