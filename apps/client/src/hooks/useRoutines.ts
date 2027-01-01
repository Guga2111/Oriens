import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { healthKey, retryFailure, settle, useRefreshHealth } from '@/hooks/useHealth';
import { routineService } from '@/services/workoutService';
import type { Routine, RoutineInput } from '@/types/health';

const routinesKey = (user: number | null) => healthKey(user, 'routines');

export function useRoutines() {
  const { userId } = useAuth();
  return useQuery({ queryKey: routinesKey(userId), enabled: userId !== null, retry: retryFailure, queryFn: ({ signal }) => routineService.list(signal) });
}

/** The routines to start from. The catalogue loads right after the API starts, and before it they come without exercises. */
export function useRoutineTemplates(enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: healthKey(userId, 'routine-templates'), enabled: enabled && userId !== null, retry: retryFailure, refetchInterval: false,
    queryFn: ({ signal }) => routineService.templates(signal),
  });
}

/** The other routines give the place to the active one, as the API does. */
const withActive = (active: Routine) => (routines: Routine[] | undefined) =>
  routines && [...(routines.some(({ id }) => id === active.id) ? [] : [active]), ...routines.map(routine => (routine.id === active.id ? active : { ...routine, active: routine.active && !active.active }))];

export function useSaveRoutine() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshHealth();
  const attempt = useCreationAttempt();
  const save = useMutation({
    retry: false,
    mutationFn: async ({ known, input }: { known: Pick<Routine, 'id' | 'version'> | null; input: RoutineInput }) => {
      if (known) return routineService.edit(known.id, known.version, input);
      try {
        const { body, key } = attempt.prepare(input);
        const saved = await routineService.create(body, key);
        attempt.reset();
        return saved;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    onSuccess: async saved => {
      await client.cancelQueries({ queryKey: routinesKey(userId) });
      client.setQueryData<Routine[]>(routinesKey(userId), withActive(saved));
      void refresh();
    },
  });
  return {
    ...save,
    /** The answer was lost: only the same request again tells whether the routine exists. */
    uncertain: attempt.uncertain,
    /** Another content is another routine, with a key of its own. */
    change: () => { attempt.reset(); save.reset(); },
    /** The routine as it is now, or null when it was deleted. */
    reread: async (id: number) => {
      const routines = await client.fetchQuery({ queryKey: routinesKey(userId), staleTime: 0, queryFn: ({ signal }) => routineService.list(signal) });
      return routines.find(routine => routine.id === id) ?? null;
    },
  };
}

export function useDeleteRoutine() {
  const refresh = useRefreshHealth();
  return useMutation({ retry: false, mutationFn: ({ id, version }: Routine) => routineService.remove(id, version), onSettled: refresh });
}

export function useActivateRoutine() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshHealth();
  return useMutation({
    retry: false,
    mutationFn: (id: number) => routineService.activate(id),
    onSuccess: async active => {
      await client.cancelQueries({ queryKey: routinesKey(userId) });
      client.setQueryData<Routine[]>(routinesKey(userId), withActive(active));
    },
    onSettled: () => { void refresh(); },
  });
}
