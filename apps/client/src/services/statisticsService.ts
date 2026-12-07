import api from './api';
import type { ActivityData, ActivityStreakData, FinanceData, HabitsData, Habit, HabitCommand, HabitOccurrence, Interval, PlanningData, TaskEvidencePage } from '@/types/statistics';

type HabitUpdateCommand = Extract<HabitCommand, { action: 'update' }>;

function buildHabitUpdatePayload(command: HabitUpdateCommand): Record<string, unknown> {
  const hasExplicitLink = command.goalId !== undefined || command.milestoneId !== undefined;
  const goalId = hasExplicitLink ? (command.goalId ?? null) : (command.habit.goal?.id ?? null);
  const milestoneId = hasExplicitLink ? (command.milestoneId ?? null) : (command.habit.milestone?.id ?? null);
  const payload: Record<string, unknown> = {
    version: command.habit.version,
    name: command.name,
    weekdays: command.weekdays,
    weeklyTarget: command.weeklyTarget,
    startTime: command.startTime ?? null,
  };
  if (hasExplicitLink || goalId !== null || milestoneId !== null) {
    payload.goalId = goalId;
    payload.milestoneId = milestoneId;
  }
  return payload;
}

export const statisticsService = {
  streak: async (user: number, signal?: AbortSignal) => (await api.get<ActivityStreakData>(`/statistics/user/${user}/streak`, { signal })).data,
  activity: async (user: number, period: Interval, signal?: AbortSignal) => (await api.get<ActivityData>(`/statistics/user/${user}/activity`, { params: period, signal })).data,
  planning: async (user: number, period: Interval, signal?: AbortSignal) => (await api.get<PlanningData>(`/statistics/user/${user}/planning`, { params: period, signal })).data,
  finance: async (user: number, period: Interval, signal?: AbortSignal) => (await api.get<FinanceData>(`/statistics/user/${user}/finance`, { params: period, signal })).data,
  habits: async (user: number, period: Interval, signal?: AbortSignal) => (await api.get<HabitsData>(`/habits/user/${user}`, { params: period, signal })).data,
  habitOccurrences: async (user: number, startDate: string, endDate: string, signal?: AbortSignal): Promise<HabitOccurrence[]> => {
    const { data } = await api.get<HabitOccurrence[]>(`/habits/user/${user}/occurrences`, {
      params: { startDate, endDate },
      signal,
    });
    return Array.isArray(data) ? data : [];
  },
  toggleHabitOccurrence: async (user: number, habitId: number, date: string, version: number, completed: boolean): Promise<Habit> =>
    (await api.put<Habit>(`/habits/user/${user}/${habitId}/executions/${date}`, { version, completed })).data,
  tasks: async (user: number, period: Interval, kind: string, page: number, projectId?: number, unassigned = false, signal?: AbortSignal) =>
    (await api.get<TaskEvidencePage>(`/statistics/user/${user}/tasks`, { params: { ...period, kind, page, size: 20, projectId, unassigned }, signal })).data,
  writeHabit: async (user: number, command: HabitCommand): Promise<Habit | null> => {
    const base = `/habits/user/${user}`;
    if (command.action === 'create') return (await api.post<Habit>(base, command.input, { headers: { 'Idempotency-Key': command.key } })).data;
    const path = `${base}/${command.habit.id}`, version = command.habit.version;
    if (command.action === 'update') return (await api.put<Habit>(path, buildHabitUpdatePayload(command))).data;
    if (command.action === 'execution') return (await api.put<Habit>(`${path}/executions/${command.date}`, { version, completed: command.completed })).data;
    if (command.action === 'pause') return (await api.post<Habit>(`${path}/pauses`, { version, startDate: command.startDate, endDate: command.endDate })).data;
    if (command.action === 'resumePause') return (await api.delete<Habit>(`${path}/pauses/${command.startDate}`, { headers: { 'If-Match': `"${version}"` } })).data;
    if (command.action === 'archive') return (await api.post<Habit>(`${path}/archive`, { version })).data;
    if (command.action === 'unarchive') return (await api.post<Habit>(`${path}/unarchive`, { version })).data;
    await api.delete(path, { headers: { 'If-Match': `"${version}"` } });
    return null;
  },
};
