import type { ObjectiveStatus } from '@/lib/objectives';
import type { TaskPriority, TaskStatus } from '@/types/task';

export type GoalIconKey =
  | 'target'
  | 'code'
  | 'cloud'
  | 'database'
  | 'briefcase'
  | 'book'
  | 'heart'
  | 'dumbbell'
  | 'wallet'
  | 'globe'
  | 'rocket'
  | 'award';

export type GoalViewMode = 'summary' | 'checklist' | 'roadmap';

export interface GoalRef {
  id: number;
  title: string;
}

export interface MilestoneRef {
  id: number;
  title: string;
}

export interface GoalView {
  id: number;
  title: string;
  description: string | null;
  completionCriteria: string | null;
  category: string | null;
  icon: string | null;
  startDate: string | null;
  dueDate: string | null;
  status: ObjectiveStatus;
  position: number;
  version: number;
}

export interface MilestoneView {
  id: number;
  goalId: number;
  title: string;
  description: string | null;
  completionCriteria: string | null;
  startDate: string | null;
  dueDate: string | null;
  status: ObjectiveStatus;
  position: number;
  version: number;
  outOfGoalRange: boolean;
}

export interface MilestoneTaskView {
  id: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  plannedDate: string | null;
  dueDate: string | null;
  projectId: number | null;
  version: number;
}

export interface GoalHabitView {
  id: number;
  name: string;
  goalId: number | null;
  milestoneId: number | null;
  startTime: string | null;
  weekdays: number[];
  weeklyTarget: number | null;
  archivedOn: string | null;
  version: number;
  completed: number;
  expected: number;
  currentStreak: number;
  longestStreak: number;
}

export interface MilestoneTreeNode extends MilestoneView {
  completedTasks: number;
  nonCancelledTasks: number;
  linkedHabitsCount: number;
  linkedTasksCount: number;
  tasks: MilestoneTaskView[];
  habits: GoalHabitView[];
}

export interface GoalTreeNode extends GoalView {
  completedMilestones: number;
  nonCancelledMilestones: number;
  consistencyCompleted: number;
  consistencyExpected: number;
  consistencyRate: number | null;
  linkedHabitsCount: number;
  linkedTasksCount: number;
  milestones: MilestoneTreeNode[];
  habits: GoalHabitView[];
}

export interface GoalTreeResponse {
  windowDays: number;
  timezone: string;
  goals: GoalTreeNode[];
}

export interface GoalWeeklyPulse {
  weekStart: string;
  weekEnd: string;
  habitCompleted: number;
  habitExpected: number;
  habitRate: number | null;
  activeGoals: number;
  inProgressMilestones: number;
  concludedMilestones: number;
}

export interface GoalConsistencyItem {
  goalId: number;
  title: string;
  icon: string | null;
  category: string | null;
  completed: number;
  expected: number;
  rate: number | null;
}

export interface GoalAttentionItem {
  kind: string;
  goalId: number;
  goalTitle: string;
  milestoneId: number | null;
  milestoneTitle: string | null;
  habitId: number | null;
  habitName: string | null;
  dueDate: string | null;
  missedCount: number | null;
  lastMissedDate: string | null;
}

export interface GoalSummaryResponse {
  windowDays: number;
  attentionDays: number;
  timezone: string;
  goalId: number | null;
  weeklyPulse: GoalWeeklyPulse;
  consistency: GoalConsistencyItem[];
  attention: GoalAttentionItem[];
}

export interface GoalDeletion {
  id: number;
  deletedMilestonesCount: number;
  detachedHabitsCount: number;
  detachedTasksCount: number;
}

export interface MilestoneDeletion {
  goalId: number;
  milestoneId: number;
  detachedHabitsCount: number;
  detachedTasksCount: number;
}

export interface CreateGoalInput {
  title: string;
  description: string | null;
  completionCriteria: string | null;
  category: string | null;
  icon: GoalIconKey | null;
  startDate: string | null;
  dueDate: string | null;
  status: ObjectiveStatus;
}

export interface PatchGoalInput {
  title?: string;
  description?: string | null;
  completionCriteria?: string | null;
  category?: string | null;
  icon?: GoalIconKey | null;
  startDate?: string | null;
  dueDate?: string | null;
  status?: ObjectiveStatus;
}

export interface CreateMilestoneInput {
  title: string;
  description: string | null;
  completionCriteria: string | null;
  startDate: string | null;
  dueDate: string | null;
  status: ObjectiveStatus;
}

export interface PatchMilestoneInput {
  title?: string;
  description?: string | null;
  completionCriteria?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  status?: ObjectiveStatus;
}
