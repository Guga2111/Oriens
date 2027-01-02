import type { MealEntry } from "../../data/healthFixtures";
import type { NutritionValues } from "../NutritionFields";

export const fieldLabelCls = "flex flex-col gap-1.5 text-sm font-medium text-foreground";
export const fieldCls = (isMobile: boolean) => (isMobile ? "h-11 bg-muted/40" : "h-9 bg-muted/40");

/** Campos vazios contam como zero; fibra não é pedida nos formulários */
export const macrosFrom = (values: NutritionValues): Pick<MealEntry, "kcal" | "p" | "c" | "g" | "fib"> => ({
  kcal: Number(values.kcal) || 0,
  p: Number(values.p) || 0,
  c: Number(values.c) || 0,
  g: Number(values.g) || 0,
  fib: 0,
});
