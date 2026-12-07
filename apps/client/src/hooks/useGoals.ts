import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { workKey } from './useWork';
import { goalService, type GoalSummaryParams } from '@/services/goalService';
import { taskService } from '@/services/taskService';
import type {
  CreateGoalInput,
  CreateMilestoneInput,
  PatchGoalInput,
  PatchMilestoneInput,
} from '@/types/goals';
import type { TaskStatus } from '@/types/task';

async function invalidateGoalsRelated(
  client: QueryClient,
  userId: number,
  options: { habits?: boolean; tasks?: boolean } = {},
) {
  const invalidations: Promise<void>[] = [
    client.invalidateQueries({ queryKey: workKey(userId, 'goals/tree') }),
    client.invalidateQueries({ queryKey: workKey(userId, 'goals/summary') }),
  ];
  if (options.habits) {
    invalidations.push(
      client.invalidateQueries({ queryKey: workKey(userId, 'statistics', 'habits') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'habits/occurrences') }),
    );
  }
  if (options.tasks) {
    invalidations.push(
      client.invalidateQueries({ queryKey: workKey(userId, 'tasks/day') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'tasks/week') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'tasks/all') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'tasks/detail') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'projects/board') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'projects/detail') }),
      client.invalidateQueries({ queryKey: workKey(userId, 'statistics', 'streak') }),
    );
  }
  await Promise.all(invalidations);
}

export function useGoalsTree(windowDays = 28, enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: workKey(userId, 'goals/tree', windowDays),
    enabled: userId !== null && enabled,
    queryFn: ({ signal }) => goalService.tree(userId!, windowDays, signal),
  });
}

export function useGoalsSummary(params: GoalSummaryParams = {}, enabled = true) {
  const { userId } = useAuth();
  const windowDays = params.windowDays ?? 28;
  const attentionDays = params.attentionDays ?? 7;
  const goalId = params.goalId ?? null;
  return useQuery({
    queryKey: workKey(userId, 'goals/summary', windowDays, attentionDays, goalId),
    enabled: userId !== null && enabled,
    queryFn: ({ signal }) =>
      goalService.summary(userId!, { windowDays, attentionDays, goalId }, signal),
  });
}

export function useCreateGoal() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ body, key }: { body: CreateGoalInput; key: string }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const goal = await goalService.createGoal(userId, body, key);
      await invalidateGoalsRelated(client, userId, { habits: true });
      return goal;
    },
  });
}

export function useUpdateGoal() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ id, version, body }: { id: number; version: number; body: PatchGoalInput }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const goal = await goalService.patchGoal(id, version, body);
      await invalidateGoalsRelated(client, userId, { habits: true });
      return goal;
    },
  });
}

export function useDeleteGoal() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ id, version }: { id: number; version: number }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const result = await goalService.deleteGoal(id, version);
      await invalidateGoalsRelated(client, userId, { habits: true, tasks: true });
      return result;
    },
  });
}

export function useCreateMilestone() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ goalId, body, key }: { goalId: number; body: CreateMilestoneInput; key: string }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const milestone = await goalService.createMilestone(goalId, body, key);
      await invalidateGoalsRelated(client, userId, { habits: true });
      return milestone;
    },
  });
}

export function useUpdateMilestone() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      goalId,
      milestoneId,
      version,
      body,
    }: {
      goalId: number;
      milestoneId: number;
      version: number;
      body: PatchMilestoneInput;
    }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const milestone = await goalService.patchMilestone(goalId, milestoneId, version, body);
      await invalidateGoalsRelated(client, userId, { habits: true });
      return milestone;
    },
  });
}

export function useDeleteMilestone() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ goalId, milestoneId, version }: { goalId: number; milestoneId: number; version: number }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const result = await goalService.deleteMilestone(goalId, milestoneId, version);
      await invalidateGoalsRelated(client, userId, { habits: true, tasks: true });
      return result;
    },
  });
}

export function useReorderMilestones() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      goalId,
      version,
      milestoneIds,
    }: {
      goalId: number;
      version: number;
      milestoneIds: number[];
    }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const milestones = await goalService.orderMilestones(goalId, version, milestoneIds);
      await invalidateGoalsRelated(client, userId);
      return milestones;
    },
  });
}

export function useLinkTaskMilestone() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      taskId,
      version,
      milestoneId,
    }: {
      taskId: number;
      version: number;
      milestoneId: number | null;
    }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const result = await taskService.patchTask(taskId, { version, milestoneId });
      await invalidateGoalsRelated(client, userId, { tasks: true });
      return result;
    },
  });
}

export function useToggleMilestoneTask() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      taskId,
      version,
      status,
    }: {
      taskId: number;
      version: number;
      status: TaskStatus;
    }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const result = await taskService.patchTask(taskId, { version, status });
      await invalidateGoalsRelated(client, userId, { tasks: true });
      return result;
    },
  });
}

export function useCreateMilestoneTask() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      milestoneId,
      title,
      key,
    }: {
      milestoneId: number;
      title: string;
      key: string;
    }) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      const result = await taskService.createTask(userId, { title, milestoneId }, key);
      await invalidateGoalsRelated(client, userId, { tasks: true });
      return result;
    },
  });
}
