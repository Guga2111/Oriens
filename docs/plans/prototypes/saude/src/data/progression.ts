import { fmt1 } from "./healthFixtures";

/** Regras em docs/plans/2026-12-25-health-slice2-rules.md */
export interface Progression {
  kind: "linear" | "double";
  stepKg: number;
  /** RIR mínimo para subir; 0 faz o RIR nunca segurar */
  minRir: number;
}

export const DEFAULT_PROGRESSION: Progression = { kind: "double", stepKg: 2.5, minRir: 1 };
export const STEP_MIN = 0.5;
export const STEP_MAX = 20;
const KG_LIMIT = 999;

/** Série efetiva da última sessão encerrada; em drop set, só a primeira etapa */
export interface LastSet {
  kg: number;
  reps: number;
  rir: number | null;
  failure?: boolean;
  drops?: { kg: number; reps: number }[];
}

export interface RepRange {
  sets: number;
  min: number;
  max: number;
}

export interface Suggestion {
  outcome: "first" | "up" | "hold";
  /** Uma por série planejada; vazia sem histórico */
  sets: { kg: number; reps: number }[];
  reason: string;
}

/** "4×8–10" → 4 séries de 8 a 10; "3×8" tem mínimo e topo iguais */
export function parsePlan(plan: string): RepRange {
  const [sets, reps] = plan.split("×");
  const [min, max = min] = reps.split("–").map(Number);
  return { sets: Number(sets), min, max };
}

export const fmtKg = (kg: number) => kg.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const planText = ({ sets, min, max }: RepRange) => `${sets} × ${min === max ? min : `${min}–${max}`}`;
const ordinals = (indexes: number[]) => indexes.map((i) => `${i + 1}ª`).join(" e ");

/** "72,5 kg × 8", "70 kg × 9, 9 e 8" ou "60 × 12, 70 × 10" */
export function describeSets(sets: { kg: number; reps: number }[]) {
  const reps = sets.map((s) => s.reps);
  const sameReps = reps.every((r) => r === reps[0]);
  const repsText = sameReps ? String(reps[0]) : `${reps.slice(0, -1).join(", ")} e ${reps[reps.length - 1]}`;
  if (sets.every((s) => s.kg === 0)) return `${repsText} repetições`;
  if (sets.every((s) => s.kg === sets[0].kg)) return `${fmtKg(sets[0].kg)} kg × ${repsText}`;
  return sets.map((s) => `${fmtKg(s.kg)} × ${s.reps}`).join(", ");
}

const lastText = (sets: LastSet[]) => {
  const same = sets.every((s) => s.kg === sets[0].kg && s.reps === sets[0].reps);
  if (!same) return describeSets(sets);
  return `${sets.length} × ${sets[0].reps}${sets[0].kg > 0 ? ` com ${fmtKg(sets[0].kg)} kg` : ""}`;
};

export function suggest(rule: Progression, plan: RepRange, last?: LastSet[]): Suggestion {
  if (!last?.length) return { outcome: "first", sets: [], reason: `Primeira vez neste exercício. Escolha a carga para fazer ${planText(plan)}.` };

  // Séries além das planejadas não entram na conta
  const done = last.slice(0, plan.sets);
  // Sem carga não há o que subir: o alvo é sempre o topo da faixa
  const bodyweight = done.every((s) => s.kg === 0);
  const target = rule.kind === "linear" && !bodyweight ? plan.min : plan.max;
  const short = done.flatMap((s, i) => (s.reps < target ? [i] : []));
  const rirOf = (s: LastSet) => (s.failure ? 0 : s.rir);
  const tight = done.flatMap((s, i) => {
    const rir = rirOf(s);
    return rir !== null && rir < rule.minRir ? [i] : [];
  });
  const complete = done.length === plan.sets;
  const up = complete && !short.length && !tight.length;

  const sets = Array.from({ length: plan.sets }, (_, i) => {
    const previous = done[Math.min(i, done.length - 1)];
    const oneMore = { kg: previous.kg, reps: previous.reps < plan.max ? previous.reps + 1 : previous.reps };
    // Peso do corpo não tem carga para subir
    if (previous.kg === 0) return oneMore;
    if (up) return { kg: Math.min(KG_LIMIT, previous.kg + rule.stepKg), reps: plan.min };
    return rule.kind === "double" ? oneMore : { kg: previous.kg, reps: Math.max(previous.reps, plan.min) };
  });

  const goal = rule.kind === "linear" && !bodyweight ? `todas com ${target} ou mais` : "no topo da faixa";
  const reason = () => {
    if (!complete) return `Na última vez foram ${done.length} de ${plan.sets} séries.`;
    if (short.length === 1) return `Na última vez, a ${ordinals(short)} série fez ${done[short[0]].reps} de ${target}.`;
    if (short.length) return `Na última vez, ${short.length} séries ficaram abaixo de ${target}.`;
    if (tight.length) {
      const first = done[tight[0]];
      return `${lastText(done)} na última vez, mas a ${ordinals(tight)} série ${first.failure ? "foi até a falha" : `ficou com RIR ${first.rir}`}. Seu mínimo para subir é RIR ${rule.minRir}.`;
    }
    return `${lastText(done)} na última vez, ${goal}.${bodyweight ? " Aumente a faixa na ficha ou use carga." : ""}`;
  };
  return { outcome: up && done.some((s) => s.kg > 0) ? "up" : "hold", sets, reason: reason() };
}

/** O que a regra faz, com os números da própria ficha */
export function explainProgression(rule: Progression, { sets, min, max }: RepRange) {
  const target = rule.kind === "linear" ? min : max;
  const rir = rule.minRir > 0 ? `, com RIR ${rule.minRir} ou mais` : "";
  const then = `sugere +${fmt1(rule.stepKg)} kg${rule.kind === "double" && min !== max ? ` e volta a ${min}` : ""}`;
  const otherwise = rule.kind === "double" && min !== max ? "Antes disso, pede mais 1 repetição." : "Antes disso, mantém a carga.";
  return `Quando ${sets === 1 ? "a série chegar" : `as ${sets} séries chegarem`} a ${target} repetições${rir}, ${then}. ${otherwise}`;
}
