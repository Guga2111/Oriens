import {
  INITIAL_FOOD_CATALOG,
  INITIAL_MEALS_BY_DAY,
  TODAY,
  WEEK_DAYS,
  fmt1,
  type DayMeals,
  type FoodCatalogItem,
  type MealEntry,
  type MealSlotKey,
  type WeekDay,
} from "./healthFixtures";

/** pending: prevista e ainda sem resposta; só "eaten" entra nas calorias */
export type MealStatus = "pending" | "eaten" | "skipped";

export interface DayMeal {
  items: MealEntry[];
  status: MealStatus;
  /** Difere do cardápio só neste dia */
  adjusted: boolean;
}

export type DayMealMap = Record<MealSlotKey, DayMeal>;

export interface DayDiet {
  planId: string | null;
  meals: DayMealMap;
}

export interface MealPlan {
  id: string;
  name: string;
  days: WeekDay[];
  meals: DayMeals;
}

export const MEAL_SLOTS: { key: MealSlotKey; name: string; ends: string }[] = [
  { key: "cafe", name: "Café da manhã", ends: "09:00" },
  { key: "almoco", name: "Almoço", ends: "14:00" },
  { key: "lanche", name: "Lanche", ends: "17:30" },
  { key: "jantar", name: "Jantar", ends: "21:30" },
  { key: "ceia", name: "Ceia", ends: "23:59" },
];

export const DIET_DAYS = [
  { key: "2026-12-23", label: "Qua, 23 dez", shortLabel: "23 dez" },
  { key: "2026-12-24", label: "Qui, 24 dez", shortLabel: "24 dez" },
  { key: "2026-12-25", label: "Hoje · Sex, 25 dez", shortLabel: "Hoje, 25" },
];

/** Hora simulada do protótipo: o lanche já passou e o jantar ainda não */
const NOW = "18:10";

export const mapSlots = <T>(value: (slot: MealSlotKey) => T) =>
  Object.fromEntries(MEAL_SLOTS.map(({ key }) => [key, value(key)])) as Record<MealSlotKey, T>;

export function entryFromFood(food: FoodCatalogItem, portions = 1): MealEntry {
  const factor = food.mult * portions;
  return {
    id: crypto.randomUUID(),
    name: food.name,
    qty: portions === 1 ? food.unitLabel : `${fmt1(portions)}× ${food.unitLabel}`,
    kcal: Math.round(food.kcal * factor),
    p: +(food.p * factor).toFixed(1),
    c: +(food.c * factor).toFixed(1),
    g: +(food.g * factor).toFixed(1),
    fib: +(food.fib * factor).toFixed(1),
    src: food.source,
    mult: portions,
  };
}

export const sumEntries = (entries: MealEntry[]) =>
  entries.reduce(
    (acc, it) => ({ kcal: acc.kcal + it.kcal, p: acc.p + it.p, c: acc.c + it.c, g: acc.g + it.g, fib: acc.fib + it.fib }),
    { kcal: 0, p: 0, c: 0, g: 0, fib: 0 },
  );

/** Só as refeições confirmadas contam no dia */
export const eatenEntries = (day: DayDiet) =>
  MEAL_SLOTS.flatMap(({ key }) => (day.meals[key].status === "eaten" ? day.meals[key].items : []));

export const isPending = (meal: DayMeal) => meal.status === "pending" && meal.items.length > 0;

/** Cópia do cardápio para o dia: mudar um não altera o outro */
export const mealFromPlan = (plan: MealPlan | undefined, slot: MealSlotKey): DayMeal => ({
  items: (plan?.meals[slot] ?? []).map((it) => ({ ...it, id: crypto.randomUUID() })),
  status: "pending",
  adjusted: false,
});

export interface MealReminder {
  day: string;
  label: string;
  meals: string[];
}

/** Refeições previstas cujo horário passou sem resposta; o aviso some quando a refeição é marcada ou pulada */
export const mealReminders = (days: Record<string, DayDiet>): MealReminder[] =>
  [...DIET_DAYS].reverse().flatMap(({ key, label }) => {
    const meals = MEAL_SLOTS.filter((s) => isPending(days[key].meals[s.key]) && (key < TODAY || s.ends < NOW));
    return meals.length ? [{ day: key, label, meals: meals.map((s) => s.name) }] : [];
  });

const foods = (...ids: string[]) =>
  ids.flatMap((id) => {
    const food = INITIAL_FOOD_CATALOG.find((f) => f.id === `f-${id}`);
    return food ? [entryFromFood(food)] : [];
  });

const TRAINING_MEALS = INITIAL_MEALS_BY_DAY[TODAY];

export const INITIAL_MEAL_PLANS: MealPlan[] = [
  {
    id: "treino",
    name: "Dia de treino",
    days: ["Seg", "Ter", "Qui", "Sex"],
    meals: { ...TRAINING_MEALS, jantar: foods("frango", "arroz", "feijao", "azeite") },
  },
  {
    id: "descanso",
    name: "Descanso",
    days: ["Qua"],
    meals: {
      cafe: foods("pao", "ovo"),
      almoco: foods("frango", "arroz", "feijao"),
      lanche: foods("whey", "banana"),
      jantar: foods("tapioca", "leite"),
      ceia: [],
    },
  },
  {
    id: "fds",
    name: "Fim de semana",
    days: ["Sáb", "Dom"],
    meals: {
      cafe: foods("tapioca", "leite"),
      almoco: foods("frango", "arroz", "feijao", "azeite"),
      lanche: foods("banana"),
      jantar: foods("pao", "ovo"),
      ceia: [],
    },
  },
];

const planned = (id: string) => INITIAL_MEAL_PLANS.find((p) => p.id === id);

export const INITIAL_DIET_DAYS: Record<string, DayDiet> = {
  "2026-12-23": { planId: "descanso", meals: mapSlots((slot) => mealFromPlan(planned("descanso"), slot)) },
  "2026-12-24": {
    planId: "treino",
    meals: mapSlots((slot) => ({ items: INITIAL_MEALS_BY_DAY["2026-12-24"][slot], status: "eaten", adjusted: slot !== "ceia" })),
  },
  "2026-12-25": {
    planId: "treino",
    meals: mapSlots((slot) => ({
      ...mealFromPlan(planned("treino"), slot),
      status: slot === "cafe" || slot === "almoco" ? "eaten" : "pending",
    })),
  },
};

export const sortDays = (days: WeekDay[]) => WEEK_DAYS.filter((d) => days.includes(d));
