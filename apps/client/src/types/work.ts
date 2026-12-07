import type { Schema } from '@/api/schema';
import type { TaskLabel } from './task-label';
import type { LocationDTO, TaskPriority, TaskStatus } from './task';

export interface WorkTask {
  labels?: TaskLabel[];
  id: number; userId: number; title: string; description: string | null;
  descriptionText?: string | null;
  descriptionDoc?: TaskDescriptionDocument | null;
  projectId: number | null; objectiveId: number | null; milestoneId?: number | null; columnId: number | null; position: number | null;
  plannedDate: string | null; startTime: string | null; dueDate: string | null; completedAt: string | null;
  createdAt: string; priority: TaskPriority; status: TaskStatus; location: LocationDTO | null; version: number;
  project: { id: number; title: string; archived: boolean; version: number; imageUrl?: string | null } | null;
  objective: { id: number; title: string } | null;
  column: { id: number; name: string; kind: TaskStatus } | null;
}
export interface TaskDescriptionDocument { schemaVersion: 1; content: JSONContent }
export interface WorkObjective {
  id: number; projectId: number; title: string; dueDate: string | null;
  description?: string | null; startDate?: string | null;
  status: 'BACKLOG' | 'PENDING' | 'ON_DOING' | 'PAUSED' | 'CONCLUDED' | 'CANCELLED'; position: number; version: number;
  /** Pinned: shown first in every view of the Objectives page. */
  favorite: boolean;
  nonCancelledTasks: number | null; completedTasks: number | null; cancelledTasks: number | null;
}
export type WorkColumn = Schema<'ColumnView'>;
export interface ProjectSummary {
  totalObjectives: number; completedObjectives: number; totalTasks: number | null;
  nonCancelledTasks: number | null; completedTasks: number | null; cancelledTasks: number | null;
  plannedTodayCount: number | null; previousPlansCount: number | null; overdueTaskCount: number | null;
  dueTodayTaskCount: number | null; overdueObjectiveCount: number;
  nextPlannedTask: WorkTask | null; nextObjective: WorkObjective | null;
}
export interface WorkProject {
  id: number; userId: number; title: string; description: string | null; color: string | null; imageUrl: string | null;
  descriptionDoc?: TaskDescriptionDocument | null;
  mode: 'SIMPLE' | 'DEVELOPMENT'; favorite: boolean; archived: boolean; lastAccessed: string | null;
  defaultPendingColumnId: number | null; defaultCompletedColumnId: number | null; version: number;
  objectives: WorkObjective[] | null; summary: ProjectSummary;
}
export interface DayResponse {
  date: string; timezone: string; planned: WorkTask[]; previousPlans: WorkTask[];
  deadlineAttention: WorkTask[]; completed: WorkTask[];
}
export interface RangeResponse { startDate: string; endDate: string; timezone: string; tasks: WorkTask[] }
export type PlanningCount = Schema<'PlanningCount'>;
export type TaskCounts = Schema<'TaskCounts'>;
export interface BoardResponse {
  projectId: number; projectVersion: number; filtered: boolean;
  columns: (WorkColumn & { totalCount: number; visibleCount: number })[];
  tasks: WorkTask[]; total: TaskCounts; visible: TaskCounts;
}
export interface TaskMutation {
  task: WorkTask; affectedProjectIds: number[]; previousPlannedDate: string | null; plannedDate: string | null;
}
export type TaskDeletion = Schema<'TaskDeletion'>;
export interface TaskPatch {
  labelIds?: number[];
  version: number; projectVersion?: number; targetProjectVersion?: number;
  title?: string; description?: string | null; projectId?: number | null; objectiveId?: number | null; milestoneId?: number | null;
  descriptionDoc?: TaskDescriptionDocument | null;
  columnId?: number; status?: TaskStatus; plannedDate?: string | null; startTime?: string | null;
  dueDate?: string | null; priority?: TaskPriority; location?: LocationDTO | null; beforeTaskId?: number | null;
}
export type TaskCreation = Omit<TaskPatch, 'version' | 'targetProjectVersion' | 'beforeTaskId' | 'status'> & { title: string };

export type WeeklyResponse = Schema<'WeeklyResponse'>;
export type SidebarProject = Pick<WorkProject, 'id' | 'title' | 'color' | 'mode' | 'favorite' | 'archived' | 'lastAccessed' | 'version'> &
  { imageUrl?: string | null };

export type ProjectActivityPage = Schema<'ProjectActivityPage'>;
export type ProjectActivityKind = Schema<'ProjectActivityView'>['kind'];

export interface ProjectCreation {
  title: string; mode: WorkProject['mode']; description?: string | null; color?: string | null;
  objectives?: { title: string; dueDate: string | null }[];
}
export type DeletionPreview = Schema<'DeletionPreview'>;
export type ProjectWrite =
  | { action: 'create'; body: ProjectCreation; key: string }
  | { action: 'metadata'; id: number; body: { version: number; title?: string; description?: string | null; color: string | null } }
  | { action: 'description'; id: number; body: { version: number; descriptionDoc: TaskDescriptionDocument | null } }
  | { action: 'convert'; id: number; version: number }
  | { action: 'delete'; id: number; version: number }
  | { action: 'picture'; id: number; version: number; file: File }
  | { action: 'objective-create'; id: number; body: { projectVersion: number; title: string; dueDate: string | null; description?: string | null; startDate?: string | null; status?: WorkObjective['status'] }; key: string }
  | { action: 'objective-patch'; id: number; objectiveId: number; body: { version: number; title?: string; description?: string | null; startDate?: string | null; dueDate?: string | null; status?: WorkObjective['status']; favorite?: boolean } }
  | { action: 'objective-delete'; id: number; objective: WorkObjective; projectVersion: number }
  | { action: 'column-create'; id: number; body: { projectVersion: number; name: string; kind: TaskStatus }; key: string }
  | { action: 'column-patch'; id: number; columnId: number; body: { projectVersion: number; version: number; name: string; kind: TaskStatus } }
  | { action: 'column-order'; id: number; body: { projectVersion: number; columnIds: number[] } }
  | { action: 'defaults'; id: number; body: { projectVersion: number; pendingColumnId: number; completedColumnId: number } }
  | { action: 'column-remove'; id: number; columnId: number; body: { projectVersion: number; targetColumnId?: number; replacementPendingColumnId?: number; replacementCompletedColumnId?: number } };
import type { JSONContent } from '@tiptap/core';
