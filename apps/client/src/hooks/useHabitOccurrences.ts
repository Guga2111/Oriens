import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { workKey } from './useWork';
import { statisticsService } from '@/services/statisticsService';
import { apiError } from '@/lib/api-error';
import { isWorkVersionConflict } from '@/lib/work-form';
import type { HabitOccurrence } from '@/types/statistics';

export function useHabitOccurrences(date: string, enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: workKey(userId, 'habits/occurrences', date),
    enabled: userId !== null && enabled,
    queryFn: ({ signal }) => statisticsService.habitOccurrences(userId!, date, date, signal),
  });
}

export interface ToggleHabitOccurrenceInput {
  habitId: number;
  date: string;
  version: number;
  completed: boolean;
}

export function useToggleHabitOccurrence() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ habitId, date, version, completed }: ToggleHabitOccurrenceInput) => {
      if (userId === null) throw new Error('Entre novamente para continuar.');
      return statisticsService.toggleHabitOccurrence(userId, habitId, date, version, completed);
    },
    onSuccess: async () => {
      if (userId === null) return;
      await Promise.all([
        client.invalidateQueries({ queryKey: workKey(userId, 'habits/occurrences') }),
        client.invalidateQueries({ queryKey: workKey(userId, 'statistics', 'habits') }),
        client.invalidateQueries({ queryKey: workKey(userId, 'statistics', 'streak') }),
        client.invalidateQueries({ queryKey: workKey(userId, 'goals/tree') }),
        client.invalidateQueries({ queryKey: workKey(userId, 'goals/summary') }),
      ]);
    },
    onError: async (error) => {
      if (userId === null) return;
      const isConflict = isWorkVersionConflict(error) || apiError(error).code === 'VERSION_CONFLICT';
      if (isConflict) {
        await client.invalidateQueries({ queryKey: workKey(userId, 'habits/occurrences') });
      }
    },
  });
}

export interface TodayHabitsState {
  occurrences: HabitOccurrence[];
  scheduled: HabitOccurrence[];
  unscheduled: HabitOccurrence[];
  optional: HabitOccurrence[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
}

/**
 * Day-mode habit occurrences for the Today screen, already filtered by the active search term
 * and partitioned into scheduled occurrences (with or without time) vs optional ("Hábitos livres de hoje").
 */
export function useTodayHabits(date: string, enabled: boolean, searchTerm: string): TodayHabitsState {
  const query = useHabitOccurrences(date, enabled);
  const occurrences = useMemo(() => (enabled ? (query.data ?? []) : []), [enabled, query.data]);
  const visible = useMemo(() => {
    if (!searchTerm) return occurrences;
    return occurrences.filter(item => item.name.toLocaleLowerCase('pt-BR').includes(searchTerm));
  }, [occurrences, searchTerm]);
  const scheduled = useMemo(() => visible.filter(item => item.state !== 'OPTIONAL'), [visible]);
  const unscheduled = useMemo(() => scheduled.filter(item => !item.startTime), [scheduled]);
  const optional = useMemo(() => visible.filter(item => item.state === 'OPTIONAL'), [visible]);

  return {
    occurrences,
    scheduled,
    unscheduled,
    optional,
    isPending: enabled && query.isPending,
    isError: enabled && query.isError,
    refetch: () => { void query.refetch(); },
  };
}
