import type { LiveExercise, LiveSet } from "../views/LiveWorkoutView";
import { bandOf, calc1RM, INITIAL_MUSCLES, type ExerciseItem, type MuscleId, type PlannedExercise } from "./healthFixtures";
import { fmtKg, parsePlan } from "./progression";
import { nextDrop, setVolume, type DropPlan } from "./setFlow";
import { LAST_EXECUTION } from "./slice2";

/** Sessão sem ficha: abre vazia e a pessoa monta na hora */
export const FREE_SESSION = "Treino livre";

/** Reduções da última vez; sem elas, 20% a menos por etapa */
export function planDrops(set: { kg: number; reps: number }, count: number, last: { kg: number; reps: number }[] = []) {
  const drops: NonNullable<LiveSet["drops"]> = [];
  for (let i = 0; i < count; i++) {
    const before = last[i];
    drops.push(before ? { ...before, prev: `${fmtKg(before.kg)}×${before.reps}` } : { ...nextDrop(drops[i - 1] ?? set), prev: "—" });
  }
  return drops;
}

/** Com a prévia da Fatia 2, a sessão parte da última execução de cada exercício, como no app */
function buildFromLast(planned: PlannedExercise, exercise: ExerciseItem): LiveExercise {
  const range = parsePlan(planned.sets);
  const last = LAST_EXECUTION[planned.id];
  const hasDrop = (drop: DropPlan | undefined, i: number) => drop && (drop.on === "all" || i === range.sets - 1);
  return {
    id: exercise.id, name: exercise.name, primary: exercise.primary, secondary: exercise.secondary,
    equip: exercise.equip, plan: planned.sets, note: exercise.cue, bestRm1: Math.max(exercise.rm1, ...(last ?? []).map((s) => calc1RM(s.kg, s.reps))),
    group: planned.group, progression: planned.progression, last, suggestion: planned.progression ? "open" : undefined,
    sets: Array.from({ length: range.sets }, (_, i): LiveSet => {
      const before = last?.[Math.min(i, last.length - 1)];
      const start = { kg: before?.kg ?? 0, reps: before?.reps ?? range.min };
      return {
        ...start, kind: "T", prev: before ? `${fmtKg(before.kg)}×${before.reps}` : "—", rir: "", done: false, pr: false,
        noLoad: !before,
        drops: hasDrop(planned.drop, i) ? planDrops(start, planned.drop!.count, before?.drops) : undefined,
      };
    }),
  };
}

export function buildWorkout(plan: PlannedExercise[], library: ExerciseItem[], fromLast = false): LiveExercise[] {
  return plan.flatMap((planned) => {
    const { id, sets } = planned;
    const exercise = library.find((item) => item.id === id);
    if (!exercise) return [];
    if (fromLast) return [buildFromLast(planned, exercise)];
    const [count, reps] = sets.split("×").map((value) => parseInt(value, 10));
    const kg = parseFloat(exercise.pr.replace(",", ".")) || 0;
    return [{
      id, name: exercise.name, primary: exercise.primary, secondary: exercise.secondary,
      equip: exercise.equip, plan: sets, note: exercise.cue, bestRm1: exercise.rm1,
      sets: Array.from({ length: count || 1 }, () => ({
        kind: "T" as const, kg, reps: reps || 1, prev: "—", rir: "1", done: false, pr: false,
      })),
    }];
  });
}

export function parsePrevious(prev: string) {
  const match = prev.replace(",", ".").match(/([\d.]+)\s*[x×]\s*(\d+)/i);
  return match && { kg: Number(match[1]), reps: Number(match[2]) };
}

/** Recorde de carga antes desta série: ficha do exercício, sessão anterior e o que já foi feito hoje */
export function previousBestKg(sets: LiveSet[], index: number, libraryPr = "") {
  const saved = Number(libraryPr.replace(",", ".").match(/([\d.]+)\s*kg/i)?.[1] ?? 0);
  const work = sets.flatMap((set, i) =>
    set.kind === "W" ? [] : [parsePrevious(set.prev)?.kg ?? 0, set.done && i !== index ? set.kg : 0],
  );
  return Math.max(saved, ...work);
}

/** Diferença de volume só nas séries que têm registro anterior; null quando não há com o que comparar. */
export function gainOverPrevious(sets: LiveSet[]) {
  const gains = sets.flatMap((set) => {
    const previous = set.kind === "W" ? null : parsePrevious(set.prev);
    if (!previous) return [];
    const drops = (set.drops ?? []).flatMap((drop) => parsePrevious(drop.prev) ?? []);
    return [setVolume(set) - setVolume({ ...previous, drops: drops.map((drop) => ({ ...drop, prev: "" })) })];
  });
  return gains.length ? gains.reduce((sum, gain) => sum + gain, 0) : null;
}

// Mesma simulação no mapa ao vivo, na conclusão e no Resumo.
export function projectWorkout(exercises: LiveExercise[], library: ExerciseItem[]) {
  const groups = Object.values(INITIAL_MUSCLES).map((base) => {
    let sessionSets = 0;
    const names: string[] = [];
    for (const ex of exercises) {
      const secondary = ex.secondary ?? library.find((item) => item.id === ex.id)?.secondary ?? [];
      const weight = ex.primary === base.id ? 1 : secondary.includes(base.id) ? 0.5 : 0;
      const count = ex.sets.filter((set) => set.done && set.kind !== "W").length;
      if (!weight || !count) continue;
      sessionSets += count * weight;
      names.push(ex.name);
    }
    const pct = Math.max(8, Math.round(base.rec - sessionSets * 14));
    const state = bandOf(pct);
    const hours = state === "fatigued" ? 36 + sessionSets * 4 : 18 + sessionSets * 3;
    const recoveryHours = state === "ready" ? 0 : Math.max(base.windowH - base.elapsedH, Math.round(hours));
    return { id: base.id, name: base.name, pct, state, sessionSets, recoveryHours, exercises: names };
  });
  return Object.fromEntries(groups.map((group) => [group.id, group])) as Record<MuscleId, typeof groups[number]>;
}
