import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import type {
  CatalogExercise, CustomExercise, Equipment, Exercise, ExerciseProgress, ExerciseRef, LastSet, MuscleGroup, Routine, RoutineExercise,
  RoutineTemplate, SessionExercise, SessionPage, SessionSummary, SetValues, WorkoutSession, WorkoutSet,
} from "../../src/types/health";
import { HEALTH_NOW, routeHealth, visualHealth } from "./health-fixtures";

const ago = (hours: number) => new Date(HEALTH_NOW.getTime() - hours * 3_600_000).toISOString();
const catalog = (id: number, name: string, primaryMuscle: MuscleGroup, secondaryMuscles: MuscleGroup[], equipment: Equipment, slug: string): Exercise => ({
  source: "CATALOG", id, name, primaryMuscle, secondaryMuscles, equipment, thumbnailUrl: `/health/exercise-media/${slug}-poster.webp`,
});

// A part of the catalogue of #323, with the numbers it has in the API.
export const pulldown = catalog(110, "Puxada frontal na polia", "BACK", ["BICEPS"], "CABLE", "lat-pulldown");
export const row = catalog(12, "Remada curvada com barra", "BACK", ["SHOULDERS", "BICEPS"], "BARBELL", "barbell-bent-over-row");
const singleRow = catalog(91, "Remada unilateral com halter", "BACK", ["SHOULDERS", "BICEPS"], "DUMBBELL", "dumbbell-single-arm-row");
const curl = catalog(96, "Rosca direta com barra W", "BICEPS", [], "BARBELL", "ez-bar-curl");
const bench = catalog(11, "Supino reto com barra", "CHEST", ["SHOULDERS", "TRICEPS"], "BARBELL", "barbell-bench-press");
const inclineBench = catalog(77, "Supino inclinado com halteres", "CHEST", ["SHOULDERS", "TRICEPS"], "DUMBBELL", "dumbbell-incline-bench-press");
const shoulderPress = catalog(87, "Desenvolvimento sentado com halteres", "SHOULDERS", ["BACK", "TRICEPS"], "DUMBBELL", "dumbbell-seated-shoulder-press");
const pushdown = catalog(51, "Tríceps na polia com corda", "TRICEPS", [], "CABLE", "cable-rope-triceps-pushdown");
const squat = catalog(10, "Agachamento livre com barra", "QUADS", ["BACK", "GLUTES"], "BARBELL", "barbell-back-squat");
const legPress = catalog(112, "Leg press 45°", "QUADS", ["HAMSTRINGS", "GLUTES"], "MACHINE", "leg-press");
const legCurl = catalog(114, "Mesa flexora", "HAMSTRINGS", ["CALVES"], "MACHINE", "lying-leg-curl");
const hipThrust = catalog(19, "Elevação pélvica com barra", "GLUTES", ["HAMSTRINGS"], "BARBELL", "barbell-hip-thrust");
const calfRaise = catalog(130, "Panturrilha em pé na máquina", "CALVES", [], "MACHINE", "machine-standing-calf-raise");
const plank = catalog(139, "Prancha", "CORE", ["GLUTES"], "BODYWEIGHT", "plank");
const cableRow = catalog(52, "Remada baixa na polia", "BACK", ["SHOULDERS", "BICEPS"], "CABLE", "cable-seated-row");
/** An exercise of the person, without photos. */
export const custom: Exercise = { source: "CUSTOM", id: 1, name: "Remada articulada do clube", primaryMuscle: "BACK", secondaryMuscles: [], equipment: "MACHINE", thumbnailUrl: null };

export const visualLibrary: Exercise[] = [
  squat, calfRaise, shoulderPress, hipThrust, legPress, legCurl, plank, pulldown, custom, cableRow, row, singleRow, curl, inclineBench, bench, pushdown,
].sort((a, b) => a.name.localeCompare(b.name));

const last = (weightKg: number, reps: number, rir: number | null = null, type: LastSet["type"] = "WORKING"): LastSet => ({ type, weightKg, reps, rir });
const planned = (exercise: Exercise, sets: number, repsMin: number, repsMax: number): RoutineExercise => ({ exercise, sets, repsMin, repsMax, last: null, note: { text: null, version: 0 } });

export const visualRoutines: Routine[] = [{
  id: 1, version: 2, name: "PPL Hipertrofia", mode: "SEQUENTIAL", active: true, next: { workoutId: 2, day: null },
  workouts: [
    { id: 1, name: "Push A — Peito, Ombro e Tríceps", weekdays: [], lastStartedAt: ago(18), exercises: [planned(bench, 4, 6, 10), planned(inclineBench, 3, 8, 12), planned(pushdown, 3, 10, 15)] },
    { id: 2, name: "Pull B — Costas e Bíceps", weekdays: [], lastStartedAt: ago(5 * 24), exercises: [planned(pulldown, 4, 8, 10), planned(row, 3, 8, 8), planned(singleRow, 3, 10, 10), planned(curl, 3, 10, 10)] },
    { id: 3, name: "Pernas A — Quadríceps e Posterior", weekdays: [], lastStartedAt: ago(4 * 24), exercises: [planned(squat, 4, 6, 10), planned(legPress, 3, 10, 15)] },
  ],
}, {
  id: 2, version: 0, name: "Upper / Lower 4×", mode: "FIXED_DAYS", active: false, next: null,
  workouts: [
    { id: 4, name: "Upper — Superiores", weekdays: [1, 4], lastStartedAt: null, exercises: [planned(bench, 4, 6, 10), planned(row, 4, 6, 10)] },
    { id: 5, name: "Lower — Inferiores", weekdays: [2, 5], lastStartedAt: null, exercises: [planned(squat, 4, 6, 10), planned(legCurl, 3, 10, 15)] },
  ],
}];

const visualTemplates: RoutineTemplate[] = [
  { key: "PPL", name: "PPL Hipertrofia", mode: "SEQUENTIAL", workouts: [
    { name: "Push — Peito, Ombro e Tríceps", weekdays: [], exercises: [{ exercise: bench, sets: 4, repsMin: 6, repsMax: 10 }, { exercise: pushdown, sets: 3, repsMin: 10, repsMax: 15 }] },
    { name: "Pull — Costas e Bíceps", weekdays: [], exercises: [{ exercise: pulldown, sets: 4, repsMin: 8, repsMax: 12 }] },
    { name: "Legs — Pernas e Panturrilhas", weekdays: [], exercises: [{ exercise: squat, sets: 4, repsMin: 6, repsMax: 10 }] },
  ] },
  { key: "UPPER_LOWER", name: "Upper / Lower 4×", mode: "FIXED_DAYS", workouts: [
    { name: "Upper — Superiores", weekdays: [1, 4], exercises: [{ exercise: bench, sets: 4, repsMin: 6, repsMax: 10 }] },
    { name: "Lower — Inferiores", weekdays: [2, 5], exercises: [{ exercise: squat, sets: 4, repsMin: 6, repsMax: 10 }] },
  ] },
  { key: "FULL_BODY", name: "Full Body 3×", mode: "FIXED_DAYS", workouts: [
    { name: "Full Body — Corpo inteiro", weekdays: [1, 3, 5], exercises: [{ exercise: squat, sets: 3, repsMin: 6, repsMax: 10 }] },
  ] },
];

const oneRepMax = (weightKg: number, reps: number) => Math.round((reps === 1 ? weightKg : weightKg * (1 + reps / 30)) * 100) / 100;
let nextId = 100;
const makeSet = (values: Partial<SetValues>): WorkoutSet => {
  const set = { type: "WORKING" as const, weightKg: null, reps: 10, rir: null, done: false, ...values };
  return { id: nextId++, version: 0, record: null, estimatedOneRepMaxKg: set.weightKg === null ? null : oneRepMax(set.weightKg, set.reps), ...set };
};
const inSession = (id: number, exercise: Exercise, previous: LastSet[], sets: WorkoutSet[], reps: [number, number] | null, note: string | null = null): SessionExercise => ({
  id, exercise, sets, repsMin: reps?.[0] ?? null, repsMax: reps?.[1] ?? null, note: { text: note, version: note ? 1 : 0 },
  last: previous.length ? { sessionId: 20, startedAt: ago(5 * 24), sets: previous } : null,
  bestBefore: previous.length ? { weightKg: Math.max(...previous.map((set) => set.weightKg)), estimatedOneRepMaxKg: Math.max(...previous.map((set) => oneRepMax(set.weightKg, set.reps))) } : null,
});

const totalsOf = (exercises: SessionExercise[]) => {
  const sets = exercises.flatMap((exercise) => exercise.sets);
  const effective = sets.filter((set) => set.done && set.type !== "WARMUP");
  return {
    doneSets: sets.filter((set) => set.done).length, totalSets: sets.length, effectiveSets: effective.length,
    volumeKg: effective.reduce((sum, set) => sum + set.weightKg! * set.reps!, 0),
  };
};
const session = (id: number, name: string, workoutId: number | null, exercises: SessionExercise[]): WorkoutSession => ({
  id, version: 3, name, workoutId, routineId: workoutId === null ? null : 1, startedAt: new Date(HEALTH_NOW.getTime() - 1_124_000).toISOString(), finishedAt: null,
  status: "IN_PROGRESS", totals: totalsOf(exercises), exercises,
});

/** The workout of the prototype: one warm-up and two sets done, 18:44 after it began. */
export const visualSession = (): WorkoutSession => session(25, "Pull B — Costas e Bíceps", 2, [
  inSession(1, pulldown, [last(45, 12, null, "WARMUP"), last(75, 10, 2), last(75, 9, 1), last(75, 8, 0, "FAILURE")], [
    makeSet({ type: "WARMUP", weightKg: 45, reps: 12, done: true }), makeSet({ weightKg: 75, reps: 10, rir: 2, done: true }),
    { ...makeSet({ weightKg: 75, reps: 10, rir: 1, done: true }) }, makeSet({ type: "FAILURE", weightKg: 75, reps: 8 }),
  ], [8, 10], "Pegada um palmo além dos ombros · pausa 1s embaixo"),
  inSession(2, row, [last(70, 8, 2), last(70, 8, 1), last(67.5, 9, 1)], [makeSet({ weightKg: 70, reps: 8 }), makeSet({ weightKg: 70, reps: 8 }), makeSet({ weightKg: 67.5, reps: 9 })], [8, 8], "Cinto opcional acima de 70 kg"),
  inSession(3, singleRow, [last(32, 10, 2), last(32, 10, 1), last(32, 9, 0)], [makeSet({ weightKg: 32 }), makeSet({ weightKg: 32 }), makeSet({ weightKg: 32, reps: 9 })], [10, 10]),
  inSession(4, curl, [last(34, 10, 2), last(34, 9, 1), last(34, 8, 0)], [makeSet({ weightKg: 34 }), makeSet({ weightKg: 34, reps: 9 }), makeSet({ weightKg: 34, reps: 8 })], [10, 10]),
]);
export const freeSession = (): WorkoutSession => session(26, "Treino livre", null, []);

const summary = (id: number, name: string, hoursAgo: number, minutes: number, volumeKg: number, sets: number, records: SessionSummary["records"] = []): SessionSummary => ({
  id, version: 1, name, startedAt: ago(hoursAgo), finishedAt: new Date(Date.parse(ago(hoursAgo)) + minutes * 60_000).toISOString(), records,
  totals: { doneSets: sets, totalSets: sets, effectiveSets: sets, volumeKg },
});
const visualHistory: SessionSummary[] = [
  summary(24, "Push A — Peito, Ombro e Tríceps", 18, 54, 9420, 18, [{ exerciseName: bench.name, weightKg: 82.5, reps: 8, estimatedOneRepMaxKg: 104.5, record: { type: "WEIGHT", valueKg: 82.5, previousKg: 80 } }]),
  summary(23, "Pull A — Costas e Bíceps", 53, 49, 8180, 15),
  summary(21, "Pernas A — Quadríceps e Posterior", 94, 58, 12640, 18, [{ exerciseName: squat.name, weightKg: 110, reps: 6, estimatedOneRepMaxKg: 132, record: { type: "WEIGHT", valueKg: 110, previousKg: 105 } }]),
];

const progress = (exercise: Exercise, weightKg: number, reps: number): ExerciseProgress => ({
  exercise, best: { weightKg, estimatedOneRepMaxKg: oneRepMax(weightKg, reps) },
  sessions: [{ date: "2026-12-20", sessionId: 20, weightKg, volumeKg: weightKg * reps, estimatedOneRepMaxKg: oneRepMax(weightKg, reps), sets: [{ weightKg, reps }] }],
});
const visualProgress = [progress(pulldown, 75, 10), progress(row, 70, 8), progress(singleRow, 32, 10), progress(curl, 34, 10), progress(bench, 82.5, 8), progress(squat, 110, 6)];

const attribution: CatalogExercise["attribution"] = {
  title: "Open Exercises Dataset", author: "Laurent Wu", url: "https://github.com/laurentwu/open-exercises-dataset", license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  changes: "Exercícios selecionados, textos traduzidos e adaptados para o português, músculos e equipamentos agrupados e animações reduzidas.",
};
const details = ({ id, name, primaryMuscle, secondaryMuscles, equipment, thumbnailUrl }: Exercise): CatalogExercise => ({
  id, name, primaryMuscle, secondaryMuscles, equipment, attribution, posterUrl: thumbnailUrl!, animationUrl: thumbnailUrl!.replace("-poster", ""),
  steps: [
    "Ajuste o apoio das coxas, sente e segure a barra além da largura dos ombros.", "Firme o tronco e incline-se um pouco para trás.",
    "Puxe a barra até a parte alta do peito, levando os cotovelos para baixo.", "Volte com controle até quase estender os braços.",
  ],
  tips: ["Evite balançar o tronco para vencer a carga."],
});
const customDetails: CustomExercise = {
  id: custom.id, version: 1, name: custom.name, primaryMuscle: custom.primaryMuscle, secondaryMuscles: [], equipment: custom.equipment, note: "Encosto na altura do peito.", link: null,
  startPhoto: null, endPhoto: null,
};

type Answer = { status: number; body: unknown };
interface WorkoutRoutes {
  session?: WorkoutSession | null;
  routines?: Routine[];
  history?: SessionSummary[];
  library?: Exercise[];
}
const problem = (status: number, code: string): Answer => ({ status, body: { code, errors: [] } });

/** What the API answers about workouts, small enough for a screen: one session, whose sets, exercises and end it keeps. */
export function fakeWorkouts({ session: current = visualSession(), routines = visualRoutines, history = visualHistory, library = visualLibrary }: WorkoutRoutes = {}) {
  let live = current;
  const change = (exercises: SessionExercise[]) => {
    live = { ...live!, version: live!.version + 1, exercises, totals: totalsOf(exercises) };
    return live;
  };
  /** A set beats what was done before it, in other sessions and in this one. */
  const recordOf = (item: SessionExercise, set: WorkoutSet): WorkoutSet["record"] => {
    if (!set.done || set.type === "WARMUP" || !set.weightKg) return null;
    const done = item.sets.filter((other) => other.id !== set.id && other.done && other.type !== "WARMUP");
    if (!item.bestBefore && !done.length) return { type: "FIRST", valueKg: set.weightKg, previousKg: null };
    const weight = Math.max(item.bestBefore?.weightKg ?? 0, ...done.map((other) => other.weightKg!));
    if (set.weightKg > weight) return { type: "WEIGHT", valueKg: set.weightKg, previousKg: weight };
    const max = Math.max(item.bestBefore?.estimatedOneRepMaxKg ?? 0, ...done.map((other) => other.estimatedOneRepMaxKg!));
    return set.estimatedOneRepMaxKg! > max ? { type: "ESTIMATED_ONE_REP_MAX", valueKg: set.estimatedOneRepMaxKg!, previousKg: max } : null;
  };
  const added = (ref: ExerciseRef) => inSession(nextId++, library.find(({ source, id }) => source === ref.source && id === ref.id)!, [], [makeSet({}), makeSet({}), makeSet({})], null);

  const inLive = (method: string, rest: string, body: unknown, version: number): Answer => {
    if (!live) return problem(404, "NOT_FOUND");
    if (method === "GET") return { status: 200, body: live };
    if (rest === "/finish") {
      const exercises = live.exercises.map((item) => ({ ...item, sets: item.sets.filter((set) => set.done) })).filter((item) => item.sets.length);
      if (!exercises.length) { live = null; return { status: 200, body: { outcome: "DISCARDED", session: null } }; }
      live = { ...change(exercises), status: "FINISHED", finishedAt: HEALTH_NOW.toISOString() };
      return { status: 200, body: { outcome: "SAVED", session: live } };
    }
    if (rest === "/exercises") return { status: 200, body: change([...live.exercises, ...(body as { exercises: ExerciseRef[] }).exercises.map(added)]) };
    const [, kind, id, more] = rest.split("/");
    if (kind === "exercises" && more) {
      const set = makeSet(body as SetValues);
      change(live.exercises.map((item) => (item.id === Number(id) ? { ...item, sets: [...item.sets, set] } : item)));
      return { status: 201, body: set };
    }
    if (kind === "exercises") {
      const at = live.exercises.findIndex((item) => item.id === Number(id));
      const kept = live.exercises[at].sets.filter((set) => set.done);
      const swapped = method === "PUT" ? [...(kept.length ? [{ ...live.exercises[at], sets: kept }] : []), added((body as { exercise: ExerciseRef }).exercise ?? body)] : [];
      return { status: 200, body: change([...live.exercises.slice(0, at), ...swapped, ...live.exercises.slice(at + 1)]) };
    }
    const item = live.exercises.find(({ sets }) => sets.some((set) => set.id === Number(id)));
    const known = item?.sets.find((set) => set.id === Number(id));
    if (!item || !known) return problem(404, "NOT_FOUND");
    if (known.version !== version) return problem(409, "VERSION_CONFLICT");
    if (method === "DELETE") {
      change(live.exercises.map((other) => ({ ...other, sets: other.sets.filter((set) => set !== known) })));
      return { status: 204, body: null };
    }
    const values = body as SetValues;
    const next: WorkoutSet = { ...known, ...values, version: known.version + 1, estimatedOneRepMaxKg: values.weightKg === null ? null : oneRepMax(values.weightKg, values.reps!) };
    next.record = recordOf(item, next);
    change(live.exercises.map((other) => ({ ...other, sets: other.sets.map((set) => (set === known ? next : set)) })));
    return { status: 200, body: next };
  };

  return {
    get session() { return live; },
    set session(next: WorkoutSession | null) { live = next; },
    /** `path` comes after `/health`; undefined for what is not about workouts. */
    answer(method: string, path: string, params: URLSearchParams, body: unknown, version: number): Answer | undefined {
      const ok = (value: unknown): Answer => ({ status: 200, body: value });
      if (path === "/exercises") {
        const text = params.get("q")?.toLowerCase() ?? "";
        const content = library.filter(({ name }) => name.toLowerCase().includes(text));
        return ok({ content, number: 0, size: 100, totalElements: content.length, totalPages: 1, last: true });
      }
      if (path.startsWith("/exercises/catalog/") && method === "GET") return ok(details(library.find(({ source, id }) => source === "CATALOG" && id === Number(path.split("/")[3]))!));
      if (path.startsWith("/exercises/custom/") && method === "GET") return ok(customDetails);
      if (path.endsWith("/note")) return ok({ text: (body as { note: string | null }).note, version: version + 1 });
      if (path === "/evolution") return ok({ exercises: visualProgress });
      if (path === "/workouts/recovery") return ok(visualHealth.recovery);
      if (path === "/workouts/routines") return ok(routines);
      if (path === "/workouts/routine-templates") return ok(visualTemplates);
      if (path === "/workouts/sessions" && method === "GET") return ok({ content: history, number: 0, size: 10, totalElements: history.length, totalPages: 1, last: true } satisfies SessionPage);
      if (path === "/workouts/sessions/current") return ok({ session: live?.status === "IN_PROGRESS" ? live : null });
      const own = /^\/workouts\/sessions\/(\d+)(.*)$/.exec(path);
      if (!own) return undefined;
      return Number(own[1]) === live?.id ? inLive(method, own[2], body, version) : problem(404, "NOT_FOUND");
    },
  };
}
export type FakeWorkouts = ReturnType<typeof fakeWorkouts>;

interface RouteOptions extends WorkoutRoutes {
  /** Every request about workouts waits for ever. */
  hold?: boolean;
  /** Every request about workouts loses the connection. */
  fail?: boolean;
  /** The pictures of the catalogue do not load. */
  noMedia?: boolean;
}

/** A picture of the catalogue, from its path after `/health`. */
export const exerciseMedia = (path: string) => ({
  contentType: "image/webp", path: fileURLToPath(new URL(`./fixtures${path.replace(/(-poster)?\.webp$/, "-poster.webp")}`, import.meta.url)),
});

/** Saúde with its workouts. Give the answer `drop = true` to lose the next changes, as in a tunnel. */
export async function routeWorkouts(page: Page, { hold = false, fail = false, noMedia = false, ...options }: RouteOptions = {}) {
  await routeHealth(page);
  const api = fakeWorkouts(options);
  const network = { drop: false, api };
  await page.route("**/visual-api/health/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/visual-api/health", "");
    if (path.startsWith("/exercise-media/")) {
      return noMedia ? route.abort("connectionfailed") : route.fulfill(exerciseMedia(path));
    }
    if (path === "/summary" || path.startsWith("/profile")) return route.fallback();
    if (hold) return;
    if (fail || (network.drop && request.method() !== "GET")) return route.abort("connectionfailed");
    const version = Number(request.headers()["if-match"]?.replaceAll('"', "") ?? 0);
    const answer = api.answer(request.method(), path, url.searchParams, request.postDataJSON(), version);
    return answer ? route.fulfill({ status: answer.status, json: answer.body }) : route.fallback();
  });
  return network;
}
