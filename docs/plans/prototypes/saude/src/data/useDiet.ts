import { useState } from "react";
import { TODAY, type MealEntry, type MealSlotKey } from "./healthFixtures";
import {
  INITIAL_DIET_DAYS,
  INITIAL_MEAL_PLANS,
  isPending,
  mapSlots,
  mealFromPlan,
  type DayMeal,
  type MealPlan,
  type MealStatus,
} from "./mealPlans";

/** Estado da dieta: cardápios fixos e a cópia de cada dia, com o check por refeição */
export function useDiet(showToast: (msg: string, undo?: () => void) => void) {
  const [plans, setPlans] = useState(INITIAL_MEAL_PLANS);
  const [days, setDays] = useState(INITIAL_DIET_DAYS);

  const putMeal = (day: string, slot: MealSlotKey, meal: DayMeal) =>
    setDays((prev) => ({ ...prev, [day]: { ...prev[day], meals: { ...prev[day].meals, [slot]: meal } } }));

  const addEntry = (day: string, slot: MealSlotKey, entry: MealEntry, replacing?: MealEntry | null) => {
    if (replacing) {
      const meal = days[day].meals[slot];
      putMeal(day, slot, { ...meal, items: meal.items.map((it) => (it.id === replacing.id ? entry : it)), adjusted: true });
      showToast(`${replacing.name} trocado por ${entry.name}`, () => putMeal(day, slot, meal));
      return;
    }
    // Atualização funcional: o modal lança vários itens em sequência
    setDays((prev) => {
      const meal = prev[day].meals[slot];
      // Fora do cardápio, adicionar já é registrar o que comeu
      const offPlan = meal.status === "skipped" || meal.items.length === 0;
      const next: DayMeal = offPlan
        ? { items: [entry], status: "eaten", adjusted: true }
        : { ...meal, items: [...meal.items, entry], adjusted: true };
      return { ...prev, [day]: { ...prev[day], meals: { ...prev[day].meals, [slot]: next } } };
    });
  };

  const updateEntry = (day: string, slot: MealSlotKey, entry: MealEntry) => {
    const meal = days[day].meals[slot];
    if (meal.items.some((it) => it.id === entry.id && it.qty === entry.qty)) return;
    putMeal(day, slot, { ...meal, items: meal.items.map((it) => (it.id === entry.id ? entry : it)), adjusted: true });
    showToast(`${entry.name}: ${entry.qty}`, () => putMeal(day, slot, meal));
  };

  const deleteEntry = (day: string, slot: MealSlotKey, id: string) => {
    const meal = days[day].meals[slot];
    const removed = meal.items.find((it) => it.id === id);
    if (!removed) return;
    const items = meal.items.filter((it) => it.id !== id);
    putMeal(day, slot, { items, status: items.length ? meal.status : "skipped", adjusted: true });
    showToast(`${removed.name} removido`, () => putMeal(day, slot, meal));
  };

  const setStatus = (day: string, slot: MealSlotKey, status: MealStatus) => {
    const { planId, meals } = days[day];
    const meal = meals[slot];
    putMeal(day, slot, meal.items.length ? { ...meal, status } : mealFromPlan(plans.find((p) => p.id === planId), slot));
  };

  /** Troca o cardápio de um dia só; o que já foi marcado ou pulado fica como está */
  const changePlan = (day: string, planId: string | null) => {
    const previous = days[day];
    const plan = plans.find((p) => p.id === planId);
    const open = (meal: DayMeal) => isPending(meal) || (meal.status === "pending" && !meal.items.length);
    setDays((prev) => ({
      ...prev,
      [day]: { planId, meals: mapSlots((s) => (open(previous.meals[s]) ? mealFromPlan(plan, s) : previous.meals[s])) },
    }));
    showToast(plan ? `Cardápio do dia: ${plan.name}` : "Dia sem cardápio", () =>
      setDays((prev) => ({ ...prev, [day]: previous })),
    );
  };

  const savePlan = (plan: MealPlan) => {
    setPlans((prev) => {
      // Cada dia da semana pertence a um cardápio só
      const others = prev.map((p) => (p.id === plan.id ? plan : { ...p, days: p.days.filter((d) => !plan.days.includes(d)) }));
      return prev.some((p) => p.id === plan.id) ? others : [...others, plan];
    });
    setDays((prev) => {
      const today = prev[TODAY];
      if (today.planId !== plan.id) return prev;
      const follows = (meal: DayMeal) => meal.status === "pending" && !meal.adjusted;
      return {
        ...prev,
        [TODAY]: { ...today, meals: mapSlots((s) => (follows(today.meals[s]) ? mealFromPlan(plan, s) : today.meals[s])) },
      };
    });
    showToast(`Cardápio “${plan.name}” salvo`);
  };

  const deletePlan = (id: string) => {
    const previous = plans;
    setPlans(plans.filter((p) => p.id !== id));
    showToast("Cardápio excluído", () => setPlans(previous));
  };

  return { plans, days, addEntry, updateEntry, deleteEntry, setStatus, changePlan, savePlan, deletePlan };
}

export type Diet = ReturnType<typeof useDiet>;
