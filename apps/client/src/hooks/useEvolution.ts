import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { healthKey, retryFailure, useRefreshHealth } from '@/hooks/useHealth';
import { mapRange, mapDays, periodRange, type EvolutionPeriod } from '@/lib/evolution';
import { healthService } from '@/services/healthService';
import type { HealthEvolution, HealthWeight, HealthWeightEdit } from '@/types/health';

/** Each period has its own answer: nothing stands in for the one that has not arrived. */
const evolutionOptions = (user: number | null, period: EvolutionPeriod, today: string) => {
  const { startDate, endDate } = periodRange(period, today);
  return queryOptions({
    queryKey: healthKey(user, 'evolution', startDate, endDate), enabled: user !== null, retry: retryFailure,
    queryFn: ({ signal }) => healthService.evolution(startDate, endDate, signal),
  });
};

export function useEvolution(period: EvolutionPeriod, today: string) {
  const { userId } = useAuth();
  return useQuery(evolutionOptions(userId, period, today));
}

/** The workouts of the map. It reads the year, so the period of one year and the map share one answer. */
export function useWorkoutMap(today: string) {
  const { userId } = useAuth();
  return useQuery({ ...evolutionOptions(userId, '1a', today), select: ({ sessions }: HealthEvolution) => mapDays(sessions, mapRange(today)) });
}

export function useWeightHistory(period: EvolutionPeriod, today: string) {
  const { userId } = useAuth();
  const { startDate, endDate } = periodRange(period, today);
  return useQuery({
    queryKey: healthKey(userId, 'weight-history', startDate, endDate), enabled: userId !== null, retry: retryFailure,
    queryFn: ({ signal }) => healthService.weights(startDate, endDate, signal),
  });
}

type Target = Pick<HealthWeight, 'id' | 'version'>;
/** Corrects a weighing. Success or refusal, what is there now is read again, so the next try has the right version. */
export function useEditWeight() {
  const refresh = useRefreshHealth();
  return useMutation({
    retry: false,
    mutationFn: ({ weight, body }: { weight: Target; body: HealthWeightEdit }) => healthService.editWeight(weight.id, weight.version, body),
    onSettled: refresh,
  });
}
