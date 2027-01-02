import api from './api';
import type {
  CustomFood, CustomFoodInput, DietDay, DietItemInput, FoodSearch, MealPlan, MealPlanInput, MealSlot, MealStatus, RecentFoods, SavedMeal, SavedMealInput,
  SavedMealPage,
} from '@/types/health';

const DAYS = '/health/diet/days';
const PLANS = '/health/diet/plans';
const FOODS = '/health/foods';
const MEALS = '/health/meals';
/** The most the API gives at once. */
const PAGE_SIZE = 100;
/** A change of the day that does not answer by then is told as not saved, so nobody trusts a number that is still waiting. */
const TIMEOUT_MS = 15_000;

const ifMatch = (version: number) => ({ timeout: TIMEOUT_MS, headers: { 'If-Match': `"${version}"` } });
const once = (key: string) => ({ timeout: TIMEOUT_MS, headers: { 'Idempotency-Key': key } });

/** Every write of a day answers the whole day. */
export const dietDayService = {
  get: async (date: string, signal?: AbortSignal): Promise<DietDay> => (await api.get<DietDay>(`${DAYS}/${date}`, { signal })).data,
  /** `version` is the one of the day; null for no plan. Only this day changes. */
  choosePlan: async (date: string, version: number, planId: number | null): Promise<DietDay> =>
    (await api.put<DietDay>(`${DAYS}/${date}/plan`, { planId }, ifMatch(version))).data,
  answer: async (date: string, meal: MealSlot, version: number, status: MealStatus): Promise<DietDay> =>
    (await api.put<DietDay>(`${DAYS}/${date}/meals/${meal}/status`, { status }, ifMatch(version))).data,
  /** The whole meal: what does not come is taken out. */
  adjust: async (date: string, meal: MealSlot, version: number, items: DietItemInput[]): Promise<DietDay> =>
    (await api.put<DietDay>(`${DAYS}/${date}/meals/${meal}`, { items }, ifMatch(version))).data,
  add: async (date: string, meal: MealSlot, item: DietItemInput, key: string): Promise<DietDay> =>
    (await api.post<DietDay>(`${DAYS}/${date}/meals/${meal}/items`, item, once(key))).data,
};

export const mealPlanService = {
  list: async (signal?: AbortSignal): Promise<MealPlan[]> => (await api.get<MealPlan[]>(PLANS, { signal })).data,
  create: async (body: MealPlanInput, key: string): Promise<MealPlan> => (await api.post<MealPlan>(PLANS, body, once(key))).data,
  edit: async (id: number, version: number, body: MealPlanInput): Promise<MealPlan> => (await api.put<MealPlan>(`${PLANS}/${id}`, body, ifMatch(version))).data,
  remove: async (id: number, version: number): Promise<void> => { await api.delete(`${PLANS}/${id}`, ifMatch(version)); },
};

export const foodService = {
  /** With `external`, it waits up to two seconds for Open Food Facts, which forbids a search for each key. */
  search: async (q: string, external: boolean, signal?: AbortSignal): Promise<FoodSearch> => (await api.get<FoodSearch>(FOODS, { params: { q, external }, signal })).data,
  recent: async (signal?: AbortSignal): Promise<RecentFoods> => (await api.get<RecentFoods>(`${FOODS}/recent`, { signal })).data,
  get: async (id: number, signal?: AbortSignal): Promise<CustomFood> => (await api.get<CustomFood>(`${FOODS}/custom/${id}`, { signal })).data,
  create: async (body: CustomFoodInput, key: string): Promise<CustomFood> => (await api.post<CustomFood>(`${FOODS}/custom`, body, once(key))).data,
  edit: async (id: number, version: number, body: CustomFoodInput): Promise<CustomFood> => (await api.put<CustomFood>(`${FOODS}/custom/${id}`, body, ifMatch(version))).data,
  remove: async (id: number, version: number): Promise<void> => { await api.delete(`${FOODS}/custom/${id}`, ifMatch(version)); },
};

export const savedMealService = {
  /** Every saved meal of the account, by name. */
  all: async (signal?: AbortSignal): Promise<SavedMeal[]> => {
    const read = async (page: number) => (await api.get<SavedMealPage>(MEALS, { params: { page, size: PAGE_SIZE }, signal })).data;
    const first = await read(0);
    const others = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => read(index + 1)));
    return [first, ...others].flatMap(page => page.content);
  },
  get: async (id: number, signal?: AbortSignal): Promise<SavedMeal> => (await api.get<SavedMeal>(`${MEALS}/${id}`, { signal })).data,
  create: async (body: SavedMealInput, key: string): Promise<SavedMeal> => (await api.post<SavedMeal>(MEALS, body, once(key))).data,
  edit: async (id: number, version: number, body: SavedMealInput): Promise<SavedMeal> => (await api.put<SavedMeal>(`${MEALS}/${id}`, body, ifMatch(version))).data,
  remove: async (id: number, version: number): Promise<void> => { await api.delete(`${MEALS}/${id}`, ifMatch(version)); },
  /** Without the limit of time of the others, as a phone may take long to send it. */
  putPhoto: async (id: number, version: number, photo: File): Promise<SavedMeal> => {
    const body = new FormData();
    body.append('file', photo);
    return (await api.put<SavedMeal>(`${MEALS}/${id}/photo`, body, { headers: ifMatch(version).headers })).data;
  },
  removePhoto: async (id: number, version: number): Promise<SavedMeal> => (await api.delete<SavedMeal>(`${MEALS}/${id}/photo`, ifMatch(version))).data,
};
