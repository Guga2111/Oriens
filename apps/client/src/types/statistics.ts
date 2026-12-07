import type { Schema } from '@/api/schema';
import type { Page, EntryDTO } from './financial';

export interface Interval { startDate: string; endDate: string }
export type AnalysisPeriod = Schema<'Period'>;
export type DayCount = Schema<'DayCount'>;
export type ActivityStreakData = Schema<'Streak'>;
export interface ActivityData { period: AnalysisPeriod; coverageFrom: string; total: number; previousTotal: number; days: DayCount[]; previousDays: DayCount[] }
export type PlanCounts = Schema<'PlanCounts'>;
export interface PlanningData { period: AnalysisPeriod; current: PlanCounts; previous: PlanCounts; overdue: number; overdueByProject: { projectId: number | null; title: string; total: number }[] }
export interface TaskEvidence { id: number; title: string; completedAt: string | null; plannedDate: string | null; dueDate: string | null; status: string; projectId: number | null; projectTitle: string | null; projectImageUrl?: string | null }
export type MoneyAmount = string;
export interface Money { income: MoneyAmount; expenses: MoneyAmount; result: MoneyAmount; entries: number }
export interface MoneyDay { date: string; income: MoneyAmount; expenses: MoneyAmount }
export interface CategoryTotal { tagId: number; name: string; amount: MoneyAmount; entries: number }
export interface FinanceData { period: AnalysisPeriod; current: Money; previous: Money; days: MoneyDay[]; categories: CategoryTotal[]; automaticEntries: number }
export type HabitState = 'DONE' | 'PENDING' | 'MISSED' | 'OPTIONAL' | 'OFF' | 'PAUSED' | 'OUTSIDE';
export type HabitOccurrenceState = 'DONE' | 'PENDING' | 'MISSED' | 'OPTIONAL' | 'UPCOMING';
export interface HabitGoalRef {
  id: number;
  title: string;
}
export interface HabitMilestoneRef {
  id: number;
  title: string;
}
export interface HabitOccurrence {
  habitId: number;
  name: string;
  date: string;
  state: HabitOccurrenceState;
  startTime: string | null;
  weeklyTarget: number | null;
  weekDone: number | null;
  version: number;
  goal?: HabitGoalRef | null;
  milestone?: HabitMilestoneRef | null;
}
/** `weeklyTarget` set: that many executions per week on any day; otherwise one on each of `weekdays`. */
export interface HabitSchedule { startDate: string; endDate: string | null; weekdays: number[]; weeklyTarget: number | null; startTime: string | null }
export interface HabitDay { date: string; state: HabitState }
export interface Habit { id: number; name: string; createdOn: string; startDate: string; endDate: string | null; archivedOn: string | null; version: number; startTime: string | null; schedules: HabitSchedule[]; pauses: Interval[]; days: HabitDay[]; completed: number; expected: number; previousCompleted: number; previousExpected: number; currentStreak: number; longestStreak: number; goal?: HabitGoalRef | null; milestone?: HabitMilestoneRef | null }
export interface HabitsData { period: AnalysisPeriod; coverageFrom: string; habits: Habit[]; days: DayCount[]; previousDays: DayCount[]; completed: number; expected: number; previousCompleted: number; previousExpected: number }
export interface HabitFrequency { weekdays: number[] | null; weeklyTarget: number | null; startTime?: string | null }
export interface HabitInput extends HabitFrequency { name: string; startDate: string; endDate: string | null; goalId?: number | null; milestoneId?: number | null }
export type HabitCommand =
  | { action: 'create'; input: HabitInput; key: string }
  | ({ action: 'update'; habit: Habit; name: string; goalId?: number | null; milestoneId?: number | null } & HabitFrequency)
  | { action: 'execution'; habit: Habit; date: string; completed: boolean }
  | { action: 'pause'; habit: Habit; startDate: string; endDate: string }
  | { action: 'resumePause'; habit: Habit; startDate: string }
  | { action: 'archive'; habit: Habit }
  | { action: 'unarchive'; habit: Habit }
  | { action: 'delete'; habit: Habit };
export interface ActivityCell { date: string; tasks: number | null; habits: number | null; total: number; covered: boolean; partial: boolean; future: boolean }
export type TaskEvidencePage = Page<TaskEvidence>;
export type FinancialEvidencePage = Page<EntryDTO>;

// Legacy dashboard contract, retained for older consumers.
export interface ChartDataPoint {
  date: string;       
  completed: number;  
}

export interface KpiData {
  value: number;
  change: number | null;
  description: string;
  additionalDescription: string;
}

export interface DashboardKpis {
  completedTasks: KpiData;
  productivityRate: KpiData;
  overdueTasks: KpiData;
  activeProjects: KpiData;
}

export interface DashboardData {
  kpi: {
    kpis: DashboardKpis;
  };
  charts: {
    tasksCompletedByTimeRangeDTOS: ChartDataPoint[];
  };
}
