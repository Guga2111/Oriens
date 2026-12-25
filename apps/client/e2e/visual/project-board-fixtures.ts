import type { BoardResponse, WorkProject, WorkTask } from '../../src/types/work';

export const counts = { totalTasks: 2, nonCancelledTasks: 2, completedTasks: 0, cancelledTasks: 0 };
export const project: WorkProject = {
  id: 9, userId: 1, title: 'Lançamento do portfólio', description: null, color: null, imageUrl: null,
  mode: 'DEVELOPMENT', version: 4, favorite: false, archived: false, lastAccessed: null,
  defaultPendingColumnId: 11, defaultCompletedColumnId: 13, objectives: [],
  summary: { ...counts, totalObjectives: 0, completedObjectives: 0, plannedTodayCount: 1,
    previousPlansCount: 0, overdueTaskCount: 0, dueTodayTaskCount: 0, overdueObjectiveCount: 0,
    nextPlannedTask: null, nextObjective: null },
};
export const columns: BoardResponse['columns'] = [
  { id: 11, projectId: 9, name: 'A fazer', kind: 'PENDING', position: 0, version: 0, totalCount: 2, visibleCount: 2 },
  { id: 12, projectId: 9, name: 'Fazendo', kind: 'ON_DOING', position: 1, version: 0, totalCount: 0, visibleCount: 0 },
  { id: 13, projectId: 9, name: 'Concluídas', kind: 'CONCLUDED', position: 2, version: 0, totalCount: 0, visibleCount: 0 },
];
export const task: WorkTask = {
  id: 101, userId: 1, title: 'Revisar a página de serviços', description: 'Conferir o texto e os links principais.',
  projectId: 9, objectiveId: null, columnId: 11, position: 0, plannedDate: '2026-11-25', startTime: '14:00:00',
  dueDate: '2026-11-28', completedAt: null, createdAt: '2026-11-25T15:00:00Z', priority: 'HIGH',
  status: 'PENDING', location: null, version: 1, project, objective: null, column: columns[0],
  labels: [{ id: 1, name: 'Site', color: 'BLUE', version: 0 }],
};
export const secondTask: WorkTask = {
  ...task, id: 102, title: 'Publicar FAQ do portfólio', position: 1, priority: 'MEDIUM',
  description: null, plannedDate: null, startTime: null, dueDate: null, labels: [],
};
export const board: BoardResponse = {
  projectId: 9, projectVersion: 4, filtered: false, columns, tasks: [task, secondTask], total: counts, visible: counts,
};
