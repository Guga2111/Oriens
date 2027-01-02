import { useRef } from 'react';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { toast, undoToast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { workKey } from '@/hooks/useWork';
import { apiError } from '@/lib/api-error';
import { healthService } from '@/services/healthService';
import type { HealthProfile, HealthProfileInput, HealthWeightInput } from '@/types/health';

/** A second click closer than this is the same double click, even when the first one has already been answered. */
export const DOUBLE_CLICK_MS = 600;

/** Every Saúde query of the account, so a write refreshes them all. */
export const healthKey = (user: number | null, ...params: unknown[]) => workKey(user, 'health', ...params);
const profileKey = (user: number | null) => healthKey(user, 'profile');

export const summaryKey = (user: number | null) => healthKey(user, 'summary');
/** Refusals answer the same every time; only a failure of the way there is worth another try. */
export const retryFailure = (count: number, error: unknown) =>
  count < 2 && !(isAxiosError(error) && error.response && error.response.status < 500);

export function useHealthProfile() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: profileKey(userId),
    enabled: userId !== null,
    retry: retryFailure,
    queryFn: ({ signal }) => healthService.profile(signal),
  });
}

/** The whole Resumo in one request. */
export function useHealthSummary() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: summaryKey(userId),
    enabled: userId !== null,
    retry: retryFailure,
    queryFn: ({ signal }) => healthService.summary(signal),
  });
}

/** Every Saúde screen shows something of what the others write. */
export function useRefreshHealth() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: healthKey(userId) });
}

/** A preview only changes with what it was asked for, so it is not asked again by the clock. */
const previewDefaults = { retry: retryFailure, refetchInterval: false, refetchOnWindowFocus: false } as const;

const planPreview = (user: number | null, input: HealthProfileInput) => queryOptions({
  ...previewDefaults,
  placeholderData: keepPreviousData,
  queryKey: healthKey(user, 'plan-preview', input),
  queryFn: ({ signal }) => healthService.previewPlan(input, signal),
});

/** The plan of a profile that is not saved yet, calculated by the API. */
export function usePlanPreview(input: HealthProfileInput, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({ ...planPreview(userId, input), enabled: enabled && userId !== null });
}

/** Asks for the plan at once and rejects with the refusal, before the screen that shows it opens. */
export function useCheckPlan() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return (input: HealthProfileInput) => client.fetchQuery(planPreview(userId, input));
}

export function useSaveHealthProfile() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({ version, input }: { version: number; input: HealthProfileInput }) => healthService.saveProfile(version, input),
    onSuccess: async saved => {
      await client.cancelQueries({ queryKey: profileKey(userId) });
      client.setQueryData<HealthProfile>(profileKey(userId), saved);
      await client.invalidateQueries({ queryKey: healthKey(userId) });
    },
    // On a conflict the next try needs the version that is there now.
    onError: () => client.invalidateQueries({ queryKey: profileKey(userId) }),
  });
}

/** "Agora não": the first steps stop opening by themselves. */
export function useDismissHealthInvite() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: healthService.dismissInvite,
    retry: 2,
    onSuccess: async saved => {
      await client.cancelQueries({ queryKey: profileKey(userId) });
      client.setQueryData<HealthProfile>(profileKey(userId), saved);
    },
  });
}

/** The trend that a weighing would give; the weight is null while it is not valid. The last answer stays meanwhile. */
export function useWeightPreview(weighedOn: string, weightKg: number | null) {
  const { userId } = useAuth();
  return useQuery({
    ...previewDefaults,
    queryKey: healthKey(userId, 'weight-preview', weighedOn, weightKg),
    enabled: userId !== null && weightKg !== null,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => healthService.previewWeight({ weighedOn, weightKg: weightKg! }, signal),
  });
}

/** Decides whether the next try repeats this one. An error with no request is an attempt that expired: the next is another. */
export function settle(attempt: ReturnType<typeof useCreationAttempt>, error: unknown) {
  // RESOURCE_GONE: the first try did record it, and it was removed since.
  if (!isAxiosError(error) || apiError(error).code === 'RESOURCE_GONE') attempt.reset();
  else attempt.failed(error);
}

/** What to tell about a write that failed: the refusal, or that nobody knows whether it got there. */
export const writeError = (error: unknown, unknown: string) =>
  apiError(error).message ?? (isAxiosError(error) || !(error instanceof Error) ? unknown : error.message);

/** Why a photo was not taken. Nginx refuses a big file before the API can say why. */
export const photoError = (error: unknown) =>
  (isAxiosError(error) && error.response?.status === 413 ? 'Envie uma imagem de até 2 MB.' : writeError(error, 'A conexão falhou.'));

export function useLogWeight() {
  const attempt = useCreationAttempt();
  const refresh = useRefreshHealth();
  const write = useMutation({
    retry: false,
    mutationFn: async (input: HealthWeightInput) => {
      try {
        const { body, key } = attempt.prepare(input);
        const saved = await healthService.logWeight(body, key);
        attempt.reset();
        return saved;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    onSuccess: refresh,
  });
  /** Another weight or note is another weighing, with a key of its own. */
  const change = () => {
    attempt.reset();
    write.reset();
  };
  const { fieldErrors } = apiError(write.error);
  const failure = write.error && (fieldErrors.map(field => field.message).join(' ')
    || writeError(write.error, 'Não foi possível confirmar a pesagem. O que você digitou continua aqui: tente de novo, ela não entra duas vezes.'));
  return { ...write, failure, change };
}

/**
 * Adds one amount of water to a day. Each click is one intention with its own key, which a retry repeats, so a request
 * that got there without an answer is not counted twice. Another amount has a hook of its own and does not wait.
 */
export function useAddWater(amountMl: number, date: string) {
  const attempt = useCreationAttempt();
  const refresh = useRefreshHealth();
  const busy = useRef(false);
  const lastClick = useRef(-Infinity);

  const undo = async (id: number) => {
    try {
      await healthService.removeWater(id);
    } catch (error) {
      toast.error(isAxiosError(error) && error.response?.status === 404
        ? 'Este registro de água já tinha sido removido.'
        : 'Não foi possível desfazer. Tente de novo em instantes.');
    }
    await refresh();
  };

  const write = useMutation({
    retry: false,
    mutationFn: async () => {
      try {
        const { body, key } = attempt.prepare({ date, amountMl });
        const saved = await healthService.addWater(body.date, body.amountMl, key);
        attempt.reset();
        undoToast(`${amountMl} ml de água registrados`, () => void undo(saved.id));
      } catch (error) {
        settle(attempt, error);
        throw error;
      } finally {
        busy.current = false;
      }
      await refresh();
    },
  });

  const send = () => {
    if (busy.current) return;
    busy.current = true;
    write.mutate();
  };
  return {
    amountMl,
    pending: write.isPending,
    /** `at` is the timestamp of the click. */
    add: (at: number) => {
      if (at - lastClick.current < DOUBLE_CLICK_MS) return;
      lastClick.current = at;
      send();
    },
    retry: send,
    error: write.error && writeError(write.error, `Não foi possível confirmar os ${amountMl} ml. Tente de novo: eles não entram duas vezes.`),
  };
}
export type WaterAmount = ReturnType<typeof useAddWater>;
