import type { ExerciseItem, PlannedExercise } from "./healthFixtures";
import type { LastSet } from "./progression";

/** Dados sintéticos da Fatia 2, só com a prévia ligada; sem ela, o protótipo é o aprovado na #321 */
const sets = (kg: number, reps: number[], rir: (number | null)[], drops?: LastSet["drops"]): LastSet[] =>
  reps.map((r, i) => ({ kg, reps: r, rir: rir[i] ?? null, drops: i === reps.length - 1 ? drops : undefined }));

/** Nunca feito: sem recorde, sem última vez e sem foto */
export const NEW_EXERCISE: ExerciseItem = {
  id: "rosca-martelo",
  name: "Rosca Martelo Halter",
  primary: "BICEPS",
  secondary: [],
  equip: "Halter",
  pr: "—",
  rm1: 0,
  cue: "Punhos neutros e cotovelos parados ao lado do corpo.",
  steps: ["Segure os halteres com as palmas voltadas para dentro.", "Suba sem girar o punho.", "Desça em 2 segundos."],
  frames: [],
};

export const SLICE2_PLAN: PlannedExercise[] = [
  { id: "puxada", sets: "3×8–10", progression: { kind: "double", stepKg: 2.5, minRir: 1 } },
  { id: "remada-curvada", sets: "4×8", progression: { kind: "linear", stepKg: 2.5, minRir: 1 }, group: "ss-1" },
  { id: "face-pull", sets: "3×15", group: "ss-1" },
  { id: NEW_EXERCISE.id, sets: "3×8–10", progression: { kind: "double", stepKg: 1, minRir: 1 } },
  { id: "rosca-w", sets: "3×10", drop: { on: "last", count: 2 } },
];

/** Séries efetivas da última sessão encerrada de cada exercício */
export const LAST_EXECUTION: Record<string, LastSet[]> = {
  puxada: sets(75, [10, 10, 10], [2, 1, 1]),
  "remada-curvada": sets(70, [8, 8, 8, 7], [2, 2, 1, 1]),
  "remada-unilateral": sets(32, [10, 10, 9], [2, 1, 1]),
  "face-pull": sets(25, [15, 15, 14], [2, 1, 1]),
  "rosca-w": sets(34, [10, 9, 8], [2, 1, 1], [{ kg: 25, reps: 8 }, { kg: 20, reps: 7 }]),
  "supino-reto": sets(82.5, [8, 7, 7], [1, 1, 1]),
  agachamento: sets(110, [6, 6, 6], [1, 1, 1]),
};
