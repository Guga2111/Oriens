import api from './api';
import type {
  HealthPlan, HealthProfile, HealthProfileInput, HealthSummary, HealthWeight, HealthWeightInput, HealthWeightPreview, WaterLog,
} from '@/types/health';

const PROFILE = '/health/profile';
const WEIGHTS = '/health/weights';

/** Every value goes in the body: an address may be kept by proxies and by the browser's history. */
export const healthService = {
  profile: async (signal?: AbortSignal): Promise<HealthProfile> => (await api.get<HealthProfile>(PROFILE, { signal })).data,

  /** The whole profile; If-Match carries the version read, 0 before the first save. */
  saveProfile: async (version: number, body: HealthProfileInput): Promise<HealthProfile> =>
    (await api.put<HealthProfile>(PROFILE, body, { headers: { 'If-Match': `"${version}"` } })).data,

  /** The plan that saving this profile now would give; nothing is saved. */
  previewPlan: async (body: HealthProfileInput, signal?: AbortSignal): Promise<HealthPlan> =>
    (await api.post<HealthPlan>(`${PROFILE}/plan-preview`, body, { signal })).data,

  dismissInvite: async (): Promise<HealthProfile> => (await api.put<HealthProfile>(`${PROFILE}/invite-dismissal`)).data,

  /** Today, the 6 days before it, the next workout and the recovery of the muscles. */
  summary: async (signal?: AbortSignal): Promise<HealthSummary> => (await api.get<HealthSummary>('/health/summary', { signal })).data,

  /** Weighing again on a day corrects the weighing of that day. */
  logWeight: async (body: HealthWeightInput, key: string): Promise<HealthWeight> =>
    (await api.post<HealthWeight>(WEIGHTS, body, { headers: { 'Idempotency-Key': key } })).data,

  /** The trend that this weighing would give; nothing is saved. */
  previewWeight: async (body: HealthWeightInput, signal?: AbortSignal): Promise<HealthWeightPreview> =>
    (await api.post<HealthWeightPreview>(`${WEIGHTS}/preview`, body, { signal })).data,

  addWater: async (date: string, amountMl: number, key: string): Promise<WaterLog> =>
    (await api.post<WaterLog>(`/health/diet/days/${date}/water`, { amountMl }, { headers: { 'Idempotency-Key': key } })).data,

  removeWater: async (id: number): Promise<void> => { await api.delete(`/health/diet/water/${id}`); },
};
