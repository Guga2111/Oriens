import type { LiveExercise } from "../views/LiveWorkoutView";

/** Sessão de exemplo que o protótipo abre em andamento */
export const SAMPLE_SESSION = "Pull B — Costas e Bíceps";
export const SAMPLE_ELAPSED_SEC = 1124;

export const INITIAL_LIVE_EXERCISES: LiveExercise[] = [
  {
    id: "puxada",
    name: "Puxada Frontal Aberta",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Cabo",
    plan: "4 × 8–10",
    note: "Pegada um palmo além dos ombros · pausa 1s embaixo",
    bestRm1: 100.0,
    sets: [
      { kind: "W", prev: "45×12", kg: 45, reps: 12, rir: "", done: true, pr: false },
      { kind: "T", prev: "75×10", kg: 75, reps: 10, rir: "2", done: true, pr: false },
      { kind: "T", prev: "75×9", kg: 77.5, reps: 10, rir: "1", done: true, pr: true },
      { kind: "F", prev: "75×8", kg: 77.5, reps: 9, rir: "0", done: false, pr: false },
    ],
  },
  {
    id: "remada-curvada",
    name: "Remada Curvada com Barra",
    primary: "BACK",
    secondary: ["BICEPS", "CORE"],
    equip: "Barra",
    plan: "3 × 8",
    note: "Cinto opcional acima de 70 kg",
    bestRm1: 88.7,
    sets: [
      { kind: "T", prev: "70×8", kg: 70, reps: 8, rir: "2", done: false, pr: false },
      { kind: "T", prev: "70×8", kg: 70, reps: 8, rir: "1", done: false, pr: false },
      { kind: "T", prev: "67,5×9", kg: 70, reps: 8, rir: "1", done: false, pr: false },
    ],
  },
  {
    id: "remada-unilateral",
    name: "Remada Unilateral Halter",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Halter",
    plan: "3 × 10",
    note: "Puxe em direção ao quadril sem girar o tronco",
    bestRm1: 42.7,
    sets: [
      { kind: "T", prev: "32×10", kg: 32, reps: 10, rir: "2", done: false, pr: false },
      { kind: "T", prev: "32×10", kg: 32, reps: 10, rir: "1", done: false, pr: false },
      { kind: "T", prev: "32×9", kg: 32, reps: 10, rir: "1", done: false, pr: false },
    ],
  },
  {
    id: "rosca-w",
    name: "Rosca Direta Barra W",
    primary: "BICEPS",
    secondary: [],
    equip: "Barra",
    plan: "3 × 10",
    note: "Descida controlada em 2s",
    bestRm1: 45.3,
    sets: [
      { kind: "T", prev: "34×10", kg: 34, reps: 10, rir: "2", done: false, pr: false },
      { kind: "T", prev: "34×9", kg: 34, reps: 10, rir: "1", done: false, pr: false },
      { kind: "F", prev: "32×11", kg: 34, reps: 9, rir: "0", done: false, pr: false },
    ],
  },
];
