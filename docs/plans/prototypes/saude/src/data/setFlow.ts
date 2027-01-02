import type { LiveExercise, LiveSet } from "../views/LiveWorkoutView";

/** Regras em docs/plans/2026-12-25-health-slice2-rules.md */
export interface DropPlan {
  on: "last" | "all";
  /** Reduções depois da série */
  count: number;
}

export const MAX_DROPS = 3;
const PLATE = 2.5;

export const letterOf = (position: number) => String.fromCharCode(65 + position);

/** Vizinhos com o mesmo grupo, em ordem; um exercício sozinho não é superset */
export function groupAt<T extends { group?: string }>(items: T[], index: number): number[] {
  const group = items[index]?.group;
  if (!group) return [];
  let from = index;
  let to = index;
  while (items[from - 1]?.group === group) from--;
  while (items[to + 1]?.group === group) to++;
  return to > from ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : [];
}

const hasPending = (ex: LiveExercise) => ex.sets.some((s) => !s.done);

/**
 * Para onde ir depois de uma série do superset: o próximo do grupo que ainda tem série, sem descanso;
 * se não houver, a volta acabou, então descansa e recomeça pelo primeiro com série por fazer.
 */
export function afterSet(exercises: LiveExercise[], index: number): { rest: boolean; index: number } {
  const group = groupAt(exercises, index);
  const ahead = group.find((i) => i > index && hasPending(exercises[i]));
  if (ahead !== undefined) return { rest: false, index: ahead };
  return { rest: true, index: group.find((i) => hasPending(exercises[i])) ?? index };
}

/** 20% a menos, arredondado para baixo ao múltiplo de 2,5 kg */
export const nextDrop = (from: { kg: number; reps: number }) => ({ kg: Math.max(0, Math.floor((from.kg * 0.8) / PLATE) * PLATE), reps: from.reps });

/** A redução precisa ser mais leve que a etapa anterior */
export function dropError(set: LiveSet) {
  const stages = [set.kg, ...(set.drops ?? []).map((d) => d.kg)];
  const wrong = stages.findIndex((kg, i) => i > 0 && kg >= stages[i - 1]);
  return wrong < 0 ? null : `A redução ${wrong} precisa ser mais leve que a etapa anterior.`;
}

export const setVolume = (set: Pick<LiveSet, "kg" | "reps" | "drops">) =>
  [{ kg: set.kg, reps: set.reps }, ...(set.drops ?? [])].reduce((sum, stage) => sum + (Number(stage.kg) || 0) * (Number(stage.reps) || 0), 0);

type Grouped = { id: string; group?: string };

/** O vizinho com quem dá para juntar: o seguinte fora do grupo ou, no fim da lista, o anterior */
export function joinTarget<T extends Grouped>(items: T[], index: number): number | null {
  const group = groupAt(items, index);
  const after = (group[group.length - 1] ?? index) + 1;
  if (after < items.length) return after;
  const before = (group[0] ?? index) - 1;
  return before >= 0 ? before : null;
}

/** Junta o exercício, com o grupo dele, ao vizinho e ao grupo do vizinho */
export function joinGroup<T extends Grouped>(items: T[], index: number, target: number): T[] {
  const members = new Set([index, target, ...groupAt(items, index), ...groupAt(items, target)]);
  // Sempre novo: dois grupos vizinhos com o mesmo valor virariam um só
  const group = crypto.randomUUID();
  return items.map((item, i) => (members.has(i) ? { ...item, group } : item));
}

/** Tira um exercício do superset. Os outros continuam juntos, então quem sai do meio vai para depois deles */
export function leaveGroup<T extends Grouped>(items: T[], index: number): T[] {
  const group = groupAt(items, index);
  if (!group.length) return items;
  const alone = { ...items[index], group: undefined };
  const rest = group.filter((i) => i !== index).map((i) => (group.length === 2 ? { ...items[i], group: undefined } : items[i]));
  const members = index === group[0] ? [alone, ...rest] : [...rest, alone];
  return [...items.slice(0, group[0]), ...members, ...items.slice(group[group.length - 1] + 1)];
}
