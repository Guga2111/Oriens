import { PULSE_7D, shortSessionName, TODAY, type PulseDay, type WeightLog } from "./healthFixtures";
import { eatenEntries, sumEntries, type DayDiet } from "./mealPlans";
import type { LiveWorkout } from "./useLiveWorkout";

/** Água por dia da semana mostrada; a mesma fonte alimenta Resumo e Dieta */
export const INITIAL_WATER: Record<string, number> = {
  "2026-12-19": 2500,
  "2026-12-20": 1800,
  "2026-12-21": 2900,
  "2026-12-22": 2650,
  "2026-12-23": 1250,
  "2026-12-24": 2750,
  "2026-12-25": 1750,
};

export const dayKeyOf = (day: PulseDay) => `${TODAY.slice(0, 8)}${day.key}`;

/** O treino de hoje vem das séries feitas, nunca de um valor estimado */
function trainingToday({ activeSession, today, totals }: Pick<LiveWorkout, "activeSession" | "today" | "totals">): Partial<PulseDay> {
  if (activeSession) {
    return {
      trained: today.length > 0,
      workout: shortSessionName(activeSession),
      trainPct: totals.total ? Math.round((totals.done / totals.total) * 100) : 0,
      trainNote: `${totals.done} de ${totals.total} séries`,
    };
  }
  if (today.length) return { trained: true, workout: shortSessionName(today[0].name), trainPct: 100, trainNote: "Feito hoje" };
  return { trained: false, workout: "Pull B", trainPct: 0, trainNote: "Previsto para hoje" };
}

export function buildPulseDays({
  diet,
  water,
  latest,
  shift,
  live,
}: {
  diet: Record<string, DayDiet>;
  water: Record<string, number>;
  latest: WeightLog;
  shift: number;
  live: Pick<LiveWorkout, "activeSession" | "today" | "totals">;
}): PulseDay[] {
  return PULSE_7D.map((day) => {
    const key = dayKeyOf(day);
    const eaten = diet[key] && eatenEntries(diet[key]);
    const totals = eaten && sumEntries(eaten);
    return {
      ...day,
      ...(totals && { kcal: Math.round(totals.kcal), prot: Math.round(totals.p), logged: eaten.length > 0 }),
      water: water[key] ?? 0,
      trend: day.today ? latest.trend : day.trend + shift,
      ...(day.today ? trainingToday(live) : { trainPct: day.trained ? 100 : null, trainNote: day.trained ? "Feito" : "Dia sem treino" }),
    };
  });
}

/** Avanço das metas do dia; descanso não conta contra a pessoa */
export function dayProgress(day: PulseDay, proteinGoal: number, waterGoal: number) {
  const pct = (value: number, goal: number) => Math.min(100, Math.round((value / Math.max(1, goal)) * 100));
  const train = day.trainPct ?? null;
  const protein = day.logged ? pct(day.prot, proteinGoal) : 0;
  const water = pct(day.water ?? 0, waterGoal);
  const parts = train === null ? [protein, water] : [train, protein, water];
  return { train, protein, water, score: Math.round(parts.reduce((sum, p) => sum + p, 0) / parts.length) };
}
