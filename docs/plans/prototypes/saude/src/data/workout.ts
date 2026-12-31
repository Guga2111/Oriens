import type { LiveExercise, LiveSet } from "../views/LiveWorkoutView";
import { bandOf, INITIAL_MUSCLES, type ExerciseItem, type MuscleId } from "./healthFixtures";

/** Sessão sem ficha: abre vazia e a pessoa monta na hora */
export const FREE_SESSION = "Treino livre";

export function buildWorkout(plan: { id: string; sets: string }[], library: ExerciseItem[]): LiveExercise[] {
  return plan.flatMap(({ id, sets }) => {
    const exercise = library.find((item) => item.id === id);
    if (!exercise) return [];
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
    return previous ? [set.kg * set.reps - previous.kg * previous.reps] : [];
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
