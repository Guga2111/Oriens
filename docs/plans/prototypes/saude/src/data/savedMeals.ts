import { useEffect, useState } from "react";
import { INITIAL_FOOD_CATALOG, type MealEntry } from "./healthFixtures";
import { entryFromFood, sumEntries } from "./mealPlans";

/** Refeição criada pela pessoa para lançar ou pôr no cardápio de uma vez */
export interface SavedMeal {
  id: string;
  name: string;
  /** Data URL no protótipo; no produto, arquivo privado servido pela API */
  photo?: string;
  items: MealEntry[];
}

const STORAGE_KEY = "oriens-proto-saved-meals";

const foods = (...picks: [id: string, portions?: number][]) =>
  picks.flatMap(([id, portions]) => {
    const food = INITIAL_FOOD_CATALOG.find((f) => f.id === `f-${id}`);
    return food ? [entryFromFood(food, portions)] : [];
  });

const INITIAL_SAVED_MEALS: SavedMeal[] = [
  { id: "pf", name: "PF Clássico", items: foods(["frango"], ["arroz", 1.5], ["feijao"], ["azeite"]) },
  { id: "nordestino", name: "Café Nordestino", items: foods(["cuscuz"], ["ovo"], ["leite", 0.75]) },
  { id: "shake", name: "Shake Pós-Treino", items: foods(["whey"], ["banana"], ["leite"]) },
];

export const describeMeal = (meal: SavedMeal) => meal.items.map((it) => it.name).join(" · ");

/** Entra como um item só, com a soma dos alimentos daquele momento */
export function entryFromMeal(meal: SavedMeal): MealEntry {
  const total = sumEntries(meal.items);
  return {
    id: crypto.randomUUID(),
    name: meal.name,
    qty: "1 refeição",
    kcal: Math.round(total.kcal),
    p: +total.p.toFixed(1),
    c: +total.c.toFixed(1),
    g: +total.g.toFixed(1),
    fib: +total.fib.toFixed(1),
    src: "REFEICAO",
    photo: meal.photo,
  };
}

function readStored(): SavedMeal[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return Array.isArray(stored) ? stored : INITIAL_SAVED_MEALS;
  } catch {
    return INITIAL_SAVED_MEALS;
  }
}

/** Refeições salvas, guardadas neste navegador enquanto o protótipo não tem API */
export function useSavedMeals(showToast: (msg: string, undo?: () => void) => void) {
  const [meals, setMeals] = useState(readStored);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(meals));
    } catch {
      showToast("Sem espaço para guardar. Tire a foto de alguma refeição.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só grava quando a lista muda
  }, [meals]);

  const save = (meal: SavedMeal) => {
    setMeals((prev) => (prev.some((m) => m.id === meal.id) ? prev.map((m) => (m.id === meal.id ? meal : m)) : [meal, ...prev]));
    showToast(`${meal.name} salva`);
  };

  const remove = (id: string) => {
    const previous = meals;
    setMeals(meals.filter((m) => m.id !== id));
    showToast("Refeição excluída", () => setMeals(previous));
  };

  return { meals, save, remove };
}
