import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { keepPreviousData, queryOptions, replaceEqualDeep, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast, undoToast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { DOUBLE_CLICK_MS, healthKey, retryFailure } from '@/hooks/useHealth';
import { useProductToday } from '@/hooks/useProductToday';
import {
  keepItem, markInputs, markItems, mealName, mealOf, placeOf, quantityLabel, restoreInputs, sameItems, withMeal, withQuantity,
} from '@/lib/diet';
import { DayConflict, DietWriter, dietWriter } from '@/lib/diet-writer';
import { dietDayService } from '@/services/dietService';
import { healthService } from '@/services/healthService';
import type { DietDay, DietItem, DietItemInput, DietMeal, MealSlot, MealStatus, WaterLog } from '@/types/health';

const TODAY_MS = 5 * 60_000;
const DAY = 'diet-day';
export const RECENT_FOODS = 'recent-foods';
/** What a change in a day does not reach: the search and who today is. The recent foods wait for the next time they open. */
const UNTOUCHED = new Set<unknown>(['food-search', 'product-today', RECENT_FOODS]);

const dayKey = (user: number | null, date: string) => healthKey(user, DAY, date);
const dayOptions = (user: number | null, date: string) => queryOptions({
  queryKey: dayKey(user, date),
  retry: retryFailure,
  // The version of a day only goes up: a read that left before a change does not bring the old state back.
  structuralSharing: (known: unknown, incoming: unknown) => {
    const before = known as DietDay | undefined;
    return before && before.version > (incoming as DietDay).version ? before : replaceEqualDeep(before, incoming);
  },
  queryFn: ({ signal }) => dietDayService.get(date, signal),
});

const todayOptions = (user: number | null, local: string) => queryOptions({
  queryKey: healthKey(user, 'product-today', local), enabled: user !== null, retry: retryFailure, staleTime: TODAY_MS, refetchInterval: TODAY_MS,
  queryFn: async ({ signal }) => (await healthService.summary(signal)).date,
});

/** Today as the API says it, in the product's time zone. Until it answers, as this device does. */
export function useHealthToday() {
  const { userId } = useAuth();
  const local = useProductToday();
  return useQuery(todayOptions(userId, local)).data ?? local;
}

/** Only what the API says, for who counts days back from it. When the day turns, the one before stays until the answer. */
export function useApiToday() {
  const { userId } = useAuth();
  return useQuery({ ...todayOptions(userId, useProductToday()), placeholderData: keepPreviousData });
}

/** Puts the day that a write answered in the cache. A read under way began before it, so it is dropped and asked again. */
function keepDay(client: QueryClient, user: number | null, day: DietDay) {
  const queryKey = dayKey(user, day.date);
  const reading = client.isFetching({ queryKey, exact: true }) > 0;
  void client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<DietDay>(queryKey, known => (known && known.version > day.version ? known : day));
  if (reading) void client.invalidateQueries({ queryKey, exact: true });
  const family = healthKey(user);
  void client.invalidateQueries({
    queryKey: family,
    predicate: ({ queryKey: [, , , name, date] }) => !UNTOUCHED.has(name) && !(name === DAY && date === day.date),
  });
  void client.invalidateQueries({ queryKey: healthKey(user, RECENT_FOODS), refetchType: 'none' });
}

const unseenId = (id: number) => `diet-${id}`;
const createWriter = (client: QueryClient, user: number | null): DietWriter => {
  const writer: DietWriter = new DietWriter({
    known: date => client.getQueryData<DietDay>(dayKey(user, date)),
    read: async date => {
      // A read already on its way may be from before the change that got no answer.
      await client.cancelQueries({ queryKey: dayKey(user, date), exact: true });
      return client.fetchQuery({ ...dayOptions(user, date), staleTime: 0, retry: false });
    },
    keep: day => keepDay(client, user, day),
    onUnseen: ({ id, write, message }) => toast.error(write.failure, {
      id: unseenId(id), duration: Infinity, description: message ?? undefined, action: { label: 'Tentar de novo', onClick: () => writer.retry(id) },
    }),
    onSettled: ({ id }) => { toast.dismiss(unseenId(id)); },
  });
  return writer;
};

export function useDietWriter() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return dietWriter(userId, () => createWriter(client, userId));
}

/** Everything that was not saved yet, of any day. */
export function usePendingWrites() {
  const writer = useDietWriter();
  return useSyncExternalStore(writer.subscribe, writer.getSnapshot);
}

/** The day with what was just answered on it. An answer that failed is not: the numbers never count what was not saved. */
export function useDietDay(date: string, enabled: boolean) {
  const { userId } = useAuth();
  const writer = useDietWriter();
  const pending = usePendingWrites();
  const query = useQuery({ ...dayOptions(userId, date), enabled: enabled && userId !== null });
  const saved = query.data;
  useEffect(() => { if (saved) writer.settle(saved); }, [saved, writer]);
  const day = useMemo(() => saved && pending.reduce(
    (shown, { write, state }) => (state === 'waiting' && write.date === date && write.show ? write.show(shown) : shown), saved), [saved, pending, date]);
  return { ...query, day };
}

const planOf = (day: DietDay) => day.plan?.id ?? null;
const version = (day: DietDay, slot: MealSlot) => mealOf(day, slot).version;

const withWater = (day: DietDay, logs: WaterLog[]): DietDay =>
  ({ ...day, water: { logs, totalMl: logs.length ? logs.reduce((sum, { amountMl }) => sum + amountMl, 0) : null } });

/** Takes a meal back to how it was, in as many steps as the API needs. */
async function restoreMeal(start: DietDay, before: DietMeal, status: MealStatus): Promise<DietDay> {
  const { date } = start;
  const slot = before.meal;
  const now = () => mealOf(day, slot);
  let day = start;
  if (!before.adjusted && now().adjusted) {
    // Emptied and then unmarked, the meal follows the plan again.
    if (now().items.length) day = await dietDayService.adjust(date, slot, version(day, slot), []);
    if (now().status !== 'PENDING') day = await dietDayService.answer(date, slot, version(day, slot), 'PENDING');
  }
  if (!sameItems(now().items, before.items)) day = await dietDayService.adjust(date, slot, version(day, slot), restoreInputs(before.items, now().items));
  return now().status === status ? day : dietDayService.answer(date, slot, version(day, slot), status);
}

const itemKey = (slot: MealSlot, item: DietItem) => `item-${slot}-${item.id}`;
/** A meal left with nothing is one that was not eaten. */
const statusWith = (items: DietItem[], status: MealStatus): MealStatus => (items.length ? (status === 'SKIPPED' ? 'EATEN' : status) : 'SKIPPED');

/** Every change of one day. Each one goes after the others, with the versions that the last one left. */
export function useDayActions(date: string) {
  const writer = useDietWriter();
  const clicks = useRef(new Map<string, number>());
  /** Each item with the last quantity asked for it, which the day may already have without having told. */
  const asked = useRef(new Map<string, DietItem>());
  /** The second click of a double click is not another intention. `at` is the timestamp of the click. */
  const isRepeated = (what: string, at: number) => {
    const last = clicks.current.get(what) ?? -Infinity;
    if (at - last < DOUBLE_CLICK_MS) return true;
    clicks.current.set(what, at);
    return false;
  };

  /** Desfazer of changes of meals, which a later change of the same meals refuses: undoing over it would lose it. */
  const offerUndo = (befores: DietMeal[], after: DietDay, message: string) => undoToast(message, () => {
    let started = false;
    writer.put({
      date, key: `undo-${crypto.randomUUID()}`, slot: befores.length === 1 ? befores[0].meal : undefined, failure: `Não foi possível desfazer: ${message}.`,
      send: async start => {
        const then = (meal: DietMeal) => mealOf(after, meal.meal);
        if (!started && befores.some(before => !sameItems(mealOf(start, before.meal).items, then(before).items))) throw new DayConflict();
        started = true;
        let day = start;
        for (const before of befores) {
          const now = mealOf(day, before.meal);
          day = await restoreMeal(day, before, now.status === then(before).status ? before.status : now.status);
        }
        return day;
      },
      done: day => started && befores.every(before => {
        const now = mealOf(day, before.meal);
        return now.status === before.status && now.adjusted === before.adjusted && sameItems(now.items, before.items);
      }),
    });
  });

  const offerPlanUndo = (before: DietDay, after: DietDay, message: string) => undoToast(message, () => {
    let started = false;
    writer.put({
      date, key: 'plan', failure: 'O cardápio do dia não voltou ao que era.',
      send: async current => {
        if (!started && planOf(current) !== planOf(after)) throw new DayConflict();
        started = true;
        let day = await dietDayService.choosePlan(date, current.version, planOf(before));
        // The exchange also takes the changes of the meals that nobody had answered.
        for (const meal of before.meals) {
          if (meal.adjusted && meal.status === 'PENDING' && mealOf(day, meal.meal).status === 'PENDING') day = await restoreMeal(day, meal, 'PENDING');
        }
        return day;
      },
    });
  });

  /**
   * Puts something else, or nothing, in the place of one item, with Desfazer. The item is looked for in the meal as it is
   * when its turn comes, where it may have another id. `next` gives what to send and, when it is known, what to show.
   */
  const replaceItem = (slot: MealSlot, item: DietItem, index: number, failure: string, message: string, next: (now: DietItem) => { send: DietItemInput | null; show?: DietItem | null }) => {
    let before: DietMeal | undefined;
    /** What the meal has to have after it, to know whether an answer that got lost did arrive. */
    let wanted = '';
    const key = itemKey(slot, item);
    const earlier = asked.current.get(key);
    const placeIn = (items: readonly DietItem[]) => {
      const at = placeOf(items, item, index);
      return at < 0 && earlier ? placeOf(items, earlier, index) : at;
    };
    writer.put({
      date, slot, key, failure,
      show: day => withMeal(day, slot, ({ items, status }) => {
        const at = placeIn(items);
        const shown = at < 0 ? undefined : next(items[at]).show;
        if (shown === undefined) return {};
        const changed = items.flatMap((one, place) => (place === at ? (shown ? [shown] : []) : [one]));
        return { items: changed, adjusted: true, status: statusWith(changed, status) };
      }),
      send: day => {
        const meal = mealOf(day, slot);
        const at = placeIn(meal.items);
        if (at < 0) throw new DayConflict();
        before = meal;
        const choice = next(meal.items[at]).send;
        const inputs = meal.items.flatMap((one, place) => (place === at ? (choice ? [choice] : []) : [keepItem(one)]));
        wanted = markInputs(inputs, meal.items);
        return dietDayService.adjust(date, slot, meal.version, inputs);
      },
      done: day => before !== undefined && markItems(mealOf(day, slot).items) === wanted,
      onSaved: day => { if (before) offerUndo([before], day, message); },
    });
  };

  return {
    answer: (slot: MealSlot, status: MealStatus, at: number) => {
      if (isRepeated(slot, at)) return;
      writer.put({
        date, slot, key: `status-${slot}`, failure: `A resposta de ${mealName(slot)} não foi salva.`,
        show: day => withMeal(day, slot, () => ({ status })),
        send: day => dietDayService.answer(date, slot, version(day, slot), status),
        done: day => mealOf(day, slot).status === status,
      });
    },
    remove: (slot: MealSlot, item: DietItem, index: number) =>
      replaceItem(slot, item, index, `${item.name} não saiu de ${mealName(slot)}.`, `${item.name} removido`, () => ({ send: null, show: null })),
    setQuantity: (slot: MealSlot, item: DietItem, index: number, quantity: number) => {
      replaceItem(slot, item, index, `A nova quantidade de ${item.name} não foi salva.`, `${item.name}: ${quantityLabel({ ...item, quantity })}`,
        now => ({ send: { ...keepItem(now), quantity }, show: withQuantity(now, quantity) }));
      asked.current.set(itemKey(slot, item), withQuantity(item, quantity));
    },
    swap: (slot: MealSlot, item: DietItem, index: number, choice: DietItemInput, name: string) =>
      replaceItem(slot, item, index, `${item.name} não foi trocado por ${name}.`, `${item.name} trocado por ${name}`, () => ({ send: choice })),
    /** One item more, with a key of its own that every retry repeats, so it never goes in twice. Returns what identifies it. */
    add: (slot: MealSlot, item: DietItemInput, name: string, onSaved: (day: DietDay, before: DietMeal) => void): string => {
      const key = crypto.randomUUID();
      let before: DietMeal | undefined;
      writer.put({
        date, slot, key, failure: `${name} não foi confirmado em ${mealName(slot)}.`,
        send: async day => {
          const now = mealOf(day, slot);
          const saved = await dietDayService.add(date, slot, item, key);
          // A repeated request answers what the first one did, and then the meal already had the item.
          if (!before || mealOf(saved, slot).version > now.version) before = now;
          return saved;
        },
        onSaved: day => { if (before) onSaved(day, before); },
      });
      return key;
    },
    offerUndo,
    choosePlan: (planId: number | null, name: string | null) => {
      let before: DietDay | undefined;
      writer.put({
        date, key: 'plan', failure: 'O cardápio do dia não foi trocado.',
        show: day => ({ ...day, plan: planId === null ? null : { id: planId, name: name ?? '', chosen: true } }),
        send: day => { before = day; return dietDayService.choosePlan(date, day.version, planId); },
        done: day => planOf(day) === planId,
        onSaved: day => { if (before) offerPlanUndo(before, day, name ? `Cardápio do dia: ${name}` : 'Dia sem cardápio'); },
      });
    },
    addWater: (amountMl: number, at: number) => {
      if (isRepeated(`water-${amountMl}`, at)) return;
      const key = crypto.randomUUID();
      let log: WaterLog | undefined;
      writer.put({
        date, key, failure: `Os ${amountMl} ml de água não foram confirmados.`,
        show: day => ({ ...day, water: { ...day.water, totalMl: (day.water.totalMl ?? 0) + amountMl } }),
        send: async day => {
          log = await healthService.addWater(date, amountMl, key);
          return withWater(day, [...day.water.logs.filter(({ id }) => id !== log!.id), log]);
        },
        onSaved: () => undoToast(`${amountMl} ml de água registrados`, () => {
          const { id } = log!;
          writer.put({
            date, key: `water-${id}`, failure: `Não foi possível tirar os ${amountMl} ml de água.`,
            show: day => withWater(day, day.water.logs.filter(one => one.id !== id)),
            send: async day => { await healthService.removeWater(id); return withWater(day, day.water.logs.filter(one => one.id !== id)); },
            done: day => !day.water.logs.some(one => one.id === id),
          });
        }),
      });
    },
  };
}
export type DayActions = ReturnType<typeof useDayActions>;
