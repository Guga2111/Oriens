import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { RECENT_FOODS } from '@/hooks/useDiet';
import { healthKey, retryFailure, settle, useRefreshHealth } from '@/hooks/useHealth';
import { isNotFound } from '@/hooks/useWorkoutSession';
import { foodService, mealPlanService, savedMealService } from '@/services/dietService';
import type { CustomFood, CustomFoodInput, FoodSearch, MealPlan, MealPlanInput, SavedMeal, SavedMealInput } from '@/types/health';

/** The signed links to the photos last 5 minutes. */
const LINKS_MS = 4 * 60_000;
/** What only changes when the person changes it is not read by the clock. */
const settled = { retry: retryFailure, refetchInterval: false, refetchOnWindowFocus: false } as const;

const SEARCH_DELAY_MS = 250;
/** Open Food Facts forbids a search for each key: it is asked only when the person stops typing. */
const EXTERNAL_DELAY_MS = 900;
const MIN_QUERY = 2;

/**
 * Searches what Oriens has while the person types and everything once they stop or confirm. Each text is a query of its
 * own, so a late answer never takes the place of a newer one, and the one that is no longer wanted is cancelled.
 */
export function useFoodSearch(text: string, confirmed: string | null) {
  const { userId } = useAuth();
  const term = text.trim().replace(/\s+/g, ' ');
  const typing = useDebouncedValue(term, SEARCH_DELAY_MS);
  const stopped = useDebouncedValue(term, EXTERNAL_DELAY_MS);
  const searching = term.length >= MIN_QUERY;
  const whole = searching && (stopped === term || confirmed === term);
  const local = useQuery({
    ...settled, queryKey: healthKey(userId, 'food-search', typing, false), enabled: searching && typing.length >= MIN_QUERY && userId !== null,
    placeholderData: keepPreviousData, queryFn: ({ signal }) => foodService.search(typing, false, signal),
  });
  const full = useQuery({
    ...settled, queryKey: healthKey(userId, 'food-search', term, true), enabled: whole && userId !== null, retry: false,
    queryFn: ({ signal }) => foodService.search(term, true, signal),
  });
  const complete = whole ? full.data : undefined;
  return searchState({
    searching, complete, local: searching ? local.data : undefined, failed: whole && full.isError, error: local.error ?? full.error,
    current: typing === term && !local.isPlaceholderData,
    retry: () => { void local.refetch(); if (whole) void full.refetch(); },
  });
}

function searchState({ searching, complete, local, failed, error, current, retry }: {
  searching: boolean; complete?: FoodSearch; local?: FoodSearch; failed: boolean; error: unknown; current: boolean; retry: () => void;
}) {
  const data = complete ?? local;
  return {
    searching, data, retry,
    /** The answer is of what is typed now, and not of a moment before. */
    settled: Boolean(complete ?? (local && current)),
    /** Still looking in Open Food Facts. */
    looking: searching && !complete && !failed,
    /** What there is to say when the search is not whole. */
    notice: complete?.notice ?? (failed && local ? 'Não foi possível completar a busca. Mostrando o que já está no Oriens.' : null),
    error: searching && !data ? error : null,
  };
}

/** What the person ate last, eats most and created, to add without searching. It keeps its order while it is open. */
export function useRecentFoods(enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    ...settled, queryKey: healthKey(userId, RECENT_FOODS), enabled: enabled && userId !== null, staleTime: 0,
    queryFn: ({ signal }) => foodService.recent(signal),
  });
}

/** Creates a record with one key for each intention, or edits it with its version. */
function useSave<T extends { id: number; version: number }, I>({ create, edit }: {
  create: (input: I, key: string) => Promise<T>; edit: (id: number, version: number, input: I) => Promise<T>;
}) {
  const attempt = useCreationAttempt();
  const refresh = useRefreshHealth();
  const save = useMutation({
    retry: false,
    mutationFn: async ({ known, input }: { known: Pick<T, 'id' | 'version'> | null; input: I }) => {
      if (known) return edit(known.id, known.version, input);
      try {
        const { body, key } = attempt.prepare(input);
        const saved = await create(body, key);
        attempt.reset();
        return saved;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    // A change of a food changes the saved meals that have it, and one of a plan changes the days that nobody answered.
    onSuccess: () => { void refresh(); },
  });
  return {
    ...save,
    /** The answer was lost: only the same request again tells whether it exists. */
    uncertain: attempt.uncertain,
    /** Another content is another record, with a key of its own. */
    change: () => { attempt.reset(); save.reset(); },
  };
}
function useRemove(remove: (id: number, version: number) => Promise<void>) {
  const refresh = useRefreshHealth();
  return useMutation({ retry: false, mutationFn: ({ id, version }: { id: number; version: number }) => remove(id, version), onSettled: () => { void refresh(); } });
}

export const useSaveFood = () => useSave<CustomFood, CustomFoodInput>(foodService);
export const useDeleteFood = () => useRemove(foodService.remove);

const savedMealsKey = (user: number | null) => healthKey(user, 'saved-meals');
export function useSavedMeals(enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: savedMealsKey(userId), enabled: enabled && userId !== null, retry: retryFailure, staleTime: LINKS_MS, refetchInterval: LINKS_MS,
    queryFn: ({ signal }) => savedMealService.all(signal),
  });
}
export const useSaveMeal = () => useSave<SavedMeal, SavedMealInput>(savedMealService);
export const useDeleteMeal = () => useRemove(savedMealService.remove);

const plansKey = (user: number | null) => healthKey(user, 'meal-plans');
export function useMealPlans(enabled = true) {
  const { userId } = useAuth();
  return useQuery({ ...settled, queryKey: plansKey(userId), enabled: enabled && userId !== null, queryFn: ({ signal }) => mealPlanService.list(signal) });
}
export const useSaveMealPlan = () => useSave<MealPlan, MealPlanInput>(mealPlanService);
export const useDeleteMealPlan = () => useRemove(mealPlanService.remove);

/** Each record as it is now, for a form that lost to another place. Null when it was deleted. */
export function useReread() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const orNull = async <T>(read: Promise<T>) => {
    try {
      return await read;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  };
  return {
    food: (id: number) => orNull(foodService.get(id)),
    meal: (id: number) => orNull(savedMealService.get(id)),
    plan: async (id: number) => {
      const plans = await client.fetchQuery({ queryKey: plansKey(userId), staleTime: 0, queryFn: ({ signal }) => mealPlanService.list(signal) });
      return plans.find(plan => plan.id === id) ?? null;
    },
  };
}

/** The photo goes after its meal, with the version that the last answer left. */
export function useMealPhoto() {
  return useMutation({
    retry: false,
    mutationFn: ({ meal, photo }: { meal: SavedMeal; photo: File | null }) => (photo
      ? savedMealService.putPhoto(meal.id, meal.version, photo) : savedMealService.removePhoto(meal.id, meal.version)),
  });
}
