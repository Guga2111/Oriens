import { useState } from "react";
import { TODAY } from "./healthFixtures";

export type Sex = "F" | "M";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "high";
export type WeightGoal = "lose" | "keep" | "gain";

export interface HealthProfile {
  sex: Sex;
  /** Data de nascimento ISO */
  birthDate: string;
  heightCm: number;
  startKg: number;
  activity: ActivityLevel;
  goal: WeightGoal;
  targetKg: number;
  /** Ritmo desejado em kg por semana, sempre positivo; 0 ao manter */
  weeklyKg: number;
  /** Calorias escolhidas à mão; ausente usa o cálculo */
  manualKcal?: number;
}

export interface DietGoals {
  kcal: number;
  p: number;
  c: number;
  g: number;
  fib: number;
  water: number;
}

export const ACTIVITY_LEVELS: { value: ActivityLevel; label: string; hint: string; factor: number }[] = [
  { value: "sedentary", label: "Pouca", hint: "Dia sentado, quase sem exercício", factor: 1.2 },
  { value: "light", label: "Leve", hint: "1 a 2 treinos por semana", factor: 1.375 },
  { value: "moderate", label: "Moderada", hint: "3 a 5 treinos por semana", factor: 1.55 },
  { value: "high", label: "Alta", hint: "6 ou mais treinos, ou trabalho físico", factor: 1.725 },
];

/** Metas do protótipo enquanto a pessoa não preenche o perfil */
export const DEFAULT_GOALS: DietGoals = { kcal: 2200, p: 165, c: 235, g: 67, fib: 30, water: 3000 };

const KCAL_PER_KG = 7700;
const MAX_WEEKLY_SHARE = 0.01;
export const MAX_KCAL = 6000;
export const MIN_AGE = 18;
export const MAX_AGE = 100;
export const CURRENT_YEAR = Number(TODAY.slice(0, 4));

/** Anos completos hoje: quem ainda não fez aniversário neste ano tem um a menos */
export const ageOf = (birthDate: string, today = TODAY) =>
  Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
export const minKcal = (sex: Sex) => (sex === "F" ? 1200 : 1500);
const kgAtBmi = (bmi: number, heightCm: number) => bmi * (heightCm / 100) ** 2;
/** Menor meta aceita: IMC 18,5 */
export const minTargetKg = (heightCm: number) => Math.ceil(kgAtBmi(18.5, heightCm) * 10) / 10;

/** Ritmos oferecidos, até 1% do peso por semana */
export const weeklyOptions = (goal: WeightGoal, kg: number) =>
  (goal === "gain" ? [0.1, 0.25, 0.5] : [0.25, 0.5, 0.75]).filter((r) => r <= kg * MAX_WEEKLY_SHARE);

/** Mifflin-St Jeor × nível de atividade, com o ajuste do ritmo escolhido */
export function computePlan(profile: HealthProfile, currentKg: number) {
  const { sex, heightCm, goal, weeklyKg } = profile;
  const bmr = 10 * currentKg + 6.25 * heightCm - 5 * ageOf(profile.birthDate) + (sex === "M" ? 5 : -161);
  const factor = ACTIVITY_LEVELS.find((a) => a.value === profile.activity)?.factor ?? 1.2;
  const tdee = Math.round((bmr * factor) / 10) * 10;
  const direction = goal === "lose" ? -1 : goal === "gain" ? 1 : 0;
  const wanted = Math.round((tdee + (direction * weeklyKg * KCAL_PER_KG) / 7) / 10) * 10;
  const suggested = Math.max(minKcal(sex), wanted);
  const kcal = profile.manualKcal ?? suggested;

  // Acima do IMC 25, proteína e gordura seguem o peso de referência, não o total
  const refKg = Math.min(currentKg, kgAtBmi(25, heightCm));
  const p = Math.round(refKg * 2);
  const g = Math.round(refKg * 0.8);
  const goals: DietGoals = {
    kcal,
    p,
    g,
    c: Math.max(0, Math.round((kcal - p * 4 - g * 9) / 4)),
    fib: Math.round((kcal / 1000) * 14),
    water: Math.round((currentKg * 35) / 500) * 500,
  };
  const realWeeklyKg = ((kcal - tdee) * 7) / KCAL_PER_KG;
  const missing = profile.targetKg - currentKg;
  const weeks = direction !== 0 && missing * realWeeklyKg > 0 ? Math.ceil(missing / realWeeklyKg) : null;
  return { tdee, suggested, limited: suggested > wanted, goals, weeks, weeklyKg: realWeeklyKg };
}

const STORAGE_KEY = "oriens-proto-health-onboarding";

/** Perfil com as metas calculadas no momento em que foi salvo */
export type SavedProfile = HealthProfile & { goals: DietGoals };

interface Onboarding {
  /** Já preencheu ou escolheu deixar para depois */
  seen: boolean;
  profile: SavedProfile | null;
}

function readStored(): Onboarding {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!stored?.seen) return { seen: false, profile: null };
    // Perfis salvos antes da data completa pedem o nascimento de novo ao editar
    return stored.profile ? { ...stored, profile: { ...stored.profile, birthDate: stored.profile.birthDate ?? "" } } : stored;
  } catch {
    return { seen: false, profile: null };
  }
}

/** Perfil de Saúde, guardado neste navegador enquanto o protótipo não tem API */
export function useHealthProfile() {
  const [state, setState] = useState(readStored);
  const update = (next: Onboarding) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Sem armazenamento, o perfil vale só até recarregar
    }
  };
  return {
    ...state,
    save: (profile: SavedProfile) => update({ seen: true, profile }),
    dismiss: () => update({ ...state, seen: true }),
    reset: () => update({ seen: false, profile: null }),
  };
}
