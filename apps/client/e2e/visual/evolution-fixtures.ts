import type { Page } from "@playwright/test";
import type {
  EvolutionPoint, Exercise, ExerciseProgress, HealthEvolution, HealthProfile, HealthWeight, HealthWeightEdit, MuscleGroup, RecordPoint,
} from "../../src/types/health";
import { blankHealth, completeProfile, HEALTH_NOW, routeHealth, visualHealth } from "./health-fixtures";
import { custom, exerciseMedia, visualLibrary } from "./workout-fixtures";

// One year of an account, made by rules instead of typed: the same numbers every time, in the shape and with the sums of the API.
const DAY_MS = 86_400_000;
const LAST_DAY = HEALTH_NOW.toISOString().slice(0, 10);
const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;
/** From -1 to 1, without any order that the eye finds. */
const noise = (seed: number) => Math.sin(seed * 12.9898) * Math.cos(seed * 78.233);
const named = (name: string) => visualLibrary.find((exercise) => exercise.name === name)!;
const [bench, squat, pulldown, row, curl, press, pushdown, legPress, plank] = [
  "Supino reto com barra", "Agachamento livre com barra", "Puxada frontal na polia", "Remada curvada com barra", "Rosca direta com barra W",
  "Desenvolvimento sentado com halteres", "Tríceps na polia com corda", "Leg press 45°", "Prancha",
].map(named);

const WEIGHING_START = addDays(LAST_DAY, -170);
const TRAINING_START = addDays(LAST_DAY, -150);
type Lift = { exercise: Exercise; startKg: number; step: number; reps: number[] };
const SPLIT: { name: string; lifts: Lift[] }[] = [
  { name: "Push A", lifts: [{ exercise: bench, startKg: 65, step: 2.5, reps: [10, 9, 8, 8] }, { exercise: press, startKg: 16, step: 1, reps: [10, 10, 9] }, { exercise: pushdown, startKg: 20, step: 1.25, reps: [12, 12, 11] }] },
  { name: "Pull A", lifts: [{ exercise: pulldown, startKg: 60, step: 2.5, reps: [10, 9, 9, 8] }, { exercise: row, startKg: 55, step: 2.5, reps: [8, 8, 8] }, { exercise: curl, startKg: 25, step: 1, reps: [10, 9, 8] }] },
  { name: "Pernas A", lifts: [{ exercise: squat, startKg: 90, step: 2.5, reps: [6, 6, 5, 5] }, { exercise: legPress, startKg: 140, step: 5, reps: [12, 12, 10] }, { exercise: plank, startKg: 0, step: 0, reps: [1, 1] }] },
];
type Done = { sessionId: number; date: string; name: string; exercises: { exercise: Exercise; sets: { weightKg: number; reps: number }[] }[] };

function workouts(): Done[] {
  const done: Done[] = [];
  const times = new Map<string, number>();
  const train = (date: string, { name, lifts }: (typeof SPLIT)[number]) => {
    const time = times.get(name) ?? 0;
    times.set(name, time + 1);
    done.push({
      sessionId: 1000 + done.length, date, name,
      exercises: lifts.map(({ exercise, startKg, step, reps }) => ({ exercise, sets: reps.map((count) => ({ weightKg: startKg + step * Math.floor(time / 3), reps: count + (startKg ? time % 3 : 20 + time) })) })),
    });
  };
  let turn = 0;
  for (let day = 0; addDays(TRAINING_START, day) < LAST_DAY; day++) {
    const weekday = new Date(addDays(TRAINING_START, day)).getUTCDay();
    const isAway = day > 62 && day < 73;
    if (!isAway && ([1, 3, 5].includes(weekday) || (weekday === 6 && noise(day) > 0.35))) train(addDays(TRAINING_START, day), SPLIT[turn++ % SPLIT.length]);
  }
  // Two workouts on one day, and one without any load.
  const twice = addDays(LAST_DAY, -11);
  done.push({ sessionId: 5000, date: twice, name: "Core em casa", exercises: [{ exercise: plank, sets: [{ weightKg: 0, reps: 40 }, { weightKg: 0, reps: 45 }] }] });
  done.push({ sessionId: 5001, date: addDays(LAST_DAY, -6), name: "Core em casa", exercises: [{ exercise: plank, sets: [{ weightKg: 0, reps: 50 }, { weightKg: 0, reps: 42 }] }] });
  done.push({ sessionId: 5002, date: twice, name: "Costas no clube", exercises: [{ exercise: { ...custom, name: "Remada do clube (antiga)" }, sets: [{ weightKg: 48, reps: 10 }, { weightKg: 50, reps: 9 }] }] });
  return done.sort((a, b) => a.date.localeCompare(b.date) || a.sessionId - b.sessionId);
}
const NOTES: Record<number, string> = { 0: "Jantar salgado", 1: "Em jejum", 3: "Em jejum" };
const weighings = (): Omit<HealthWeight, "trendKg">[] => Array.from({ length: 171 }, (_, day) => day).filter((day) => day === 170 || day === 0 || noise(day + 3) > -0.1).map((day) => ({
  id: 300 + day, version: 0, weighedOn: addDays(WEIGHING_START, day), weightKg: day === 170 ? 80.8 : round(84.4 - day * 0.026 + noise(day) * 0.7, 1), note: NOTES[170 - day] ?? null,
}));

const oneRepMax = (weightKg: number, reps: number) => round(reps === 1 ? weightKg : weightKg * (1 + reps / 30), 1);
const volumeOf = (sets: { weightKg: number; reps: number }[]) => sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0);
const keyOf = ({ source, id }: Pick<Exercise, "source" | "id">) => `${source}:${id}`;

/** The trend of the spec: each weighing pulls it by 10%, more after days without one. */
function withTrend(weights: Omit<HealthWeight, "trendKg">[]): HealthWeight[] {
  let trend = 0;
  return weights.map((weight, index) => {
    const share = index ? 1 - 0.9 ** daysBetween(weights[index - 1].weighedOn, weight.weighedOn) : 1;
    trend += share * (weight.weightKg - trend);
    return { ...weight, trendKg: round(trend) };
  });
}

function recordsOf(done: Done[]): RecordPoint[] {
  const best = new Map<string, { weightKg: number; oneRepMaxKg: number }>();
  return done.flatMap(({ date, sessionId, exercises }) => exercises.flatMap(({ exercise, sets }) => sets.flatMap(({ weightKg, reps }): RecordPoint[] => {
    if (!weightKg) return [];
    const before = best.get(keyOf(exercise));
    const estimatedOneRepMaxKg = oneRepMax(weightKg, reps);
    best.set(keyOf(exercise), { weightKg: Math.max(before?.weightKg ?? 0, weightKg), oneRepMaxKg: Math.max(before?.oneRepMaxKg ?? 0, estimatedOneRepMaxKg) });
    const type = !before ? null : weightKg > before.weightKg ? "WEIGHT" as const : estimatedOneRepMaxKg > before.oneRepMaxKg ? "ESTIMATED_ONE_REP_MAX" as const : null;
    if (!before || !type) return [];
    const values = type === "WEIGHT" ? { valueKg: weightKg, previousKg: before.weightKg } : { valueKg: estimatedOneRepMaxKg, previousKg: before.oneRepMaxKg };
    return [{ date, sessionId, source: exercise.source, id: exercise.id, record: { exerciseName: exercise.name, weightKg, reps, estimatedOneRepMaxKg, record: { type, ...values } } }];
  })));
}

/** What the API answers about the evolution and the weighings, which it keeps. `blank` is an account that recorded nothing. */
export function fakeEvolution({ blank = false }: { blank?: boolean } = {}) {
  const done = blank ? [] : workouts();
  const records = recordsOf(done);
  let weighed = blank ? [] : weighings();

  const evolution = (startDate: string, endDate: string): HealthEvolution => {
    const weights = withTrend(weighed);
    const trendOn = (date: string) => weights.filter(({ weighedOn }) => weighedOn <= date).pop()?.trendKg ?? null;
    const points = Array.from({ length: daysBetween(startDate, endDate) + 1 }, (_, index): EvolutionPoint => {
      const date = addDays(startDate, index);
      const seed = daysBetween("2026-01-01", date);
      const isToday = date === LAST_DAY;
      const ate = !blank && date >= TRAINING_START && (isToday || noise(seed + 1) < 0.55);
      const own = done.filter((session) => session.date === date);
      return {
        date, weightKg: weights.find(({ weighedOn }) => weighedOn === date)?.weightKg ?? null, trendKg: trendOn(date), waterMl: null,
        intake: { nutrition: ate ? { kcal: isToday ? 1010 : Math.round(2210 + noise(seed) * 330), proteinG: isToday ? 87 : round(160 + noise(seed + 9) * 20, 1), carbsG: 210, fatG: 66, fiberG: 28 } : null, missing: [] },
        goalKcal: blank || date < TRAINING_START ? null : date < "2026-12-10" ? 2300 : 2200,
        volumeKg: own.length ? own.reduce((sum, { exercises }) => sum + exercises.reduce((total, { sets }) => total + volumeOf(sets), 0), 0) : null,
      };
    });
    const over = points.filter(({ date }) => date < LAST_DAY);
    const logged = over.flatMap(({ intake }) => (intake.nutrition ? [intake.nutrition] : []));
    const mean = (of: (one: (typeof logged)[number]) => number) => round(logged.reduce((sum, one) => sum + of(one), 0) / logged.length, 1);
    const inPeriod = done.filter(({ date }) => date >= startDate && date <= endDate);
    const exercises = new Map<string, ExerciseProgress>();
    for (const { sessionId, date, exercises: own } of inPeriod) for (const { exercise, sets } of own) {
      const all = done.flatMap((session) => session.exercises).filter((other) => keyOf(other.exercise) === keyOf(exercise)).flatMap((other) => other.sets);
      const hasLoad = all.some(({ weightKg }) => weightKg > 0);
      const entry = exercises.get(keyOf(exercise)) ?? {
        exercise, sessions: [],
        best: hasLoad ? { weightKg: Math.max(...all.map(({ weightKg }) => weightKg)), estimatedOneRepMaxKg: Math.max(...all.map(({ weightKg, reps }) => oneRepMax(weightKg, reps))) } : null,
      };
      entry.sessions.push({
        sessionId, date, sets, weightKg: Math.max(...sets.map(({ weightKg }) => weightKg)), volumeKg: volumeOf(sets),
        estimatedOneRepMaxKg: Math.max(...sets.map(({ weightKg, reps }) => oneRepMax(weightKg, reps))),
      });
      exercises.set(keyOf(exercise), entry);
    }
    const sets = inPeriod.flatMap((session) => session.exercises);
    const goals = [...new Set(points.flatMap(({ goalKcal }) => (goalKcal === null ? [] : [goalKcal])))];
    const first = points[0].trendKg;
    const weekAgo = trendOn(addDays(LAST_DAY, -7));
    const latest = weights[weights.length - 1] ?? null;
    return {
      startDate, endDate, points, records: records.filter(({ date }) => date >= startDate && date <= endDate),
      goals: goals.map((kcal) => ({ ...visualHealth.days[0].goal!, startsOn: kcal === 2200 ? "2026-12-10" : TRAINING_START, kcal })),
      average: { days: over.length, loggedDays: logged.length, missing: [], nutrition: logged.length ? { kcal: Math.round(mean(({ kcal }) => kcal)), proteinG: mean(({ proteinG }) => proteinG!), carbsG: 210, fatG: 66, fiberG: 28 } : null },
      weight: {
        latest, changeKg: first === null ? null : round(trendOn(endDate)! - first),
        weeklyPace: latest && weekAgo !== null ? { status: "AVAILABLE", changeKg: round(latest.trendKg - weekAgo) } : { status: "INSUFFICIENT_DATA", changeKg: null },
      },
      sessions: inPeriod.map(({ sessionId, date, name, exercises: own }) => ({ sessionId, date, name, effectiveSets: own.flatMap((one) => one.sets).length, volumeKg: own.reduce((sum, one) => sum + volumeOf(one.sets), 0) })),
      muscles: visualHealth.recovery.muscles.map(({ muscle }: { muscle: MuscleGroup }) => {
        const primarySets = sets.filter(({ exercise }) => exercise.primaryMuscle === muscle).reduce((sum, own) => sum + own.sets.length, 0);
        return { muscle, primarySets, equivalentSets: primarySets + sets.filter(({ exercise }) => exercise.secondaryMuscles.includes(muscle)).reduce((sum, own) => sum + own.sets.length / 2, 0) };
      }),
      exercises: [...exercises.values()].sort((a, b) => b.sessions.length - a.sessions.length || a.exercise.name.localeCompare(b.exercise.name)),
    };
  };

  return {
    /** `path` comes after `/health`; undefined for what is not about the evolution. */
    answer(method: string, path: string, params: URLSearchParams, body: unknown, version: number): { status: number; body: unknown } | undefined {
      const [startDate, endDate] = [params.get("startDate")!, params.get("endDate")!];
      if (path === "/evolution") return { status: 200, body: evolution(startDate, endDate) };
      if (path === "/weights" && method === "GET") {
        const weights = withTrend(weighed);
        return { status: 200, body: { startDate, endDate, weights: weights.filter(({ weighedOn }) => weighedOn >= startDate && weighedOn <= endDate).reverse(), latest: weights[weights.length - 1] ?? null, weeklyPace: evolution(startDate, endDate).weight.weeklyPace } };
      }
      if (path === "/weights/preview") {
        const { weighedOn, weightKg } = body as { weighedOn: string; weightKg: number };
        const before = weighed.filter((weight) => weight.weighedOn < weighedOn);
        const trends = withTrend([...before, { id: 0, version: 0, note: null, weighedOn, weightKg }]);
        return { status: 200, body: { weighedOn, trendKg: trends[trends.length - 1].trendKg, previous: trends[trends.length - 2] ?? null } };
      }
      const id = Number(/^\/weights\/(\d+)$/.exec(path)?.[1]);
      if (!id) return undefined;
      const known = weighed.find((weight) => weight.id === id);
      if (!known) return { status: 404, body: { code: "NOT_FOUND", detail: "Pesagem não encontrada.", errors: [] } };
      if (known.version !== version) return { status: 409, body: { code: "VERSION_CONFLICT", errors: [] } };
      if (method === "DELETE") {
        weighed = weighed.filter((weight) => weight !== known);
        return { status: 204, body: null };
      }
      const { weightKg, note = null } = body as HealthWeightEdit;
      weighed = weighed.map((weight) => (weight === known ? { ...known, weightKg, note: note ?? null, version: version + 1 } : weight));
      return { status: 200, body: withTrend(weighed).find((weight) => weight.id === id) };
    },
  };
}

export const evolutionProfile: HealthProfile = { ...completeProfile, plan: { ...completeProfile.plan!, weightKg: 84.1, calculatedOn: "2026-07-28", kcal: 2200 } };

interface EvolutionRoutes { blank?: boolean; profile?: HealthProfile; hold?: boolean; fail?: boolean }

/** Saúde with its evolution. */
export async function routeEvolution(page: Page, { blank = false, profile = blank ? { status: "DISMISSED", version: 1, profile: null, plan: null } : evolutionProfile, hold = false, fail = false }: EvolutionRoutes = {}) {
  await routeHealth(page, { profile, summary: blank ? blankHealth : visualHealth });
  const api = fakeEvolution({ blank });
  await page.route("**/visual-api/health/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/visual-api/health", "");
    if (path.startsWith("/exercise-media/")) return route.fulfill(exerciseMedia(path));
    const isOwn = path === "/evolution" || path.startsWith("/weights");
    if (!isOwn) return route.fallback();
    if (hold) return;
    if (fail) return route.abort("connectionfailed");
    const answer = api.answer(request.method(), path, url.searchParams, request.postDataJSON(), Number(request.headers()["if-match"]?.replaceAll('"', "") ?? 0))!;
    return answer.status === 204 ? route.fulfill({ status: 204 }) : route.fulfill({ status: answer.status, json: answer.body });
  });
}
