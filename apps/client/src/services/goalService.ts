import api from './api';
import type {
  CreateGoalInput,
  CreateMilestoneInput,
  GoalDeletion,
  GoalSummaryResponse,
  GoalTreeResponse,
  GoalView,
  MilestoneDeletion,
  MilestoneView,
  PatchGoalInput,
  PatchMilestoneInput,
} from '@/types/goals';

export interface GoalSummaryParams {
  windowDays?: number;
  attentionDays?: number;
  goalId?: number | null;
}

export const goalService = {
  tree: async (userId: number, windowDays = 28, signal?: AbortSignal): Promise<GoalTreeResponse> => {
    const { data } = await api.get<GoalTreeResponse>(`/goals/user/${userId}/tree`, {
      params: { windowDays },
      signal,
    });
    return {
      windowDays: data?.windowDays ?? windowDays,
      timezone: data?.timezone ?? 'America/Recife',
      goals: Array.isArray(data?.goals) ? data.goals : [],
    };
  },

  summary: async (
    userId: number,
    params: GoalSummaryParams = {},
    signal?: AbortSignal,
  ): Promise<GoalSummaryResponse> => {
    const queryParams: Record<string, number> = {
      windowDays: params.windowDays ?? 28,
      attentionDays: params.attentionDays ?? 7,
    };
    if (params.goalId != null) {
      queryParams.goalId = params.goalId;
    }
    const { data } = await api.get<GoalSummaryResponse>(`/goals/user/${userId}/summary`, {
      params: queryParams,
      signal,
    });
    return {
      windowDays: data?.windowDays ?? queryParams.windowDays,
      attentionDays: data?.attentionDays ?? queryParams.attentionDays,
      timezone: data?.timezone ?? 'America/Recife',
      goalId: data?.goalId ?? params.goalId ?? null,
      weeklyPulse: data?.weeklyPulse ?? {
        weekStart: '',
        weekEnd: '',
        habitCompleted: 0,
        habitExpected: 0,
        habitRate: null,
        activeGoals: 0,
        inProgressMilestones: 0,
        concludedMilestones: 0,
      },
      consistency: Array.isArray(data?.consistency) ? data.consistency : [],
      attention: Array.isArray(data?.attention) ? data.attention : [],
    };
  },

  createGoal: async (userId: number, body: CreateGoalInput, key: string): Promise<GoalView> =>
    (await api.post<GoalView>(`/goals/user/${userId}`, body, { headers: { 'Idempotency-Key': key } })).data,

  patchGoal: async (goalId: number, version: number, body: PatchGoalInput): Promise<GoalView> =>
    (await api.patch<GoalView>(`/goals/${goalId}`, body, { headers: { 'If-Match': `"${version}"` } })).data,

  deleteGoal: async (goalId: number, version: number): Promise<GoalDeletion> =>
    (await api.delete<GoalDeletion>(`/goals/${goalId}`, { headers: { 'If-Match': `"${version}"` } })).data,

  createMilestone: async (goalId: number, body: CreateMilestoneInput, key: string): Promise<MilestoneView> =>
    (await api.post<MilestoneView>(`/goals/${goalId}/milestones`, body, { headers: { 'Idempotency-Key': key } })).data,

  patchMilestone: async (
    goalId: number,
    milestoneId: number,
    version: number,
    body: PatchMilestoneInput,
  ): Promise<MilestoneView> =>
    (
      await api.patch<MilestoneView>(`/goals/${goalId}/milestones/${milestoneId}`, body, {
        headers: { 'If-Match': `"${version}"` },
      })
    ).data,

  deleteMilestone: async (goalId: number, milestoneId: number, version: number): Promise<MilestoneDeletion> =>
    (
      await api.delete<MilestoneDeletion>(`/goals/${goalId}/milestones/${milestoneId}`, {
        headers: { 'If-Match': `"${version}"` },
      })
    ).data,

  orderMilestones: async (goalId: number, version: number, milestoneIds: number[]): Promise<MilestoneView[]> =>
    (
      await api.put<MilestoneView[]>(
        `/goals/${goalId}/milestones/order`,
        { milestoneIds },
        { headers: { 'If-Match': `"${version}"` } },
      )
    ).data,
};
