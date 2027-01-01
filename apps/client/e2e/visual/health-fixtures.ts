import type { Page, Route } from "@playwright/test";
import type {
  HealthPlan, HealthProfile, HealthProfileInput, HealthSummary, HealthWeight, HealthWeightInput, MuscleGroup, MuscleRecovery, PulseDay,
  RecoveryBand, WorkoutSession,
} from "../../src/types/health";

/** Friday, December 25, the day of the prototype; the numbers are its sample ones. */
export const HEALTH_NOW = new Date("2026-12-25T15:00:00Z");
const TODAY = "2026-12-25";
const goal = { startsOn: "2026-12-01", kcal: 2200, proteinG: 165, carbsG: 235, fatG: 67, fiberG: 30, waterMl: 3000 };

const percent = (value: number | null, target: number) => (value === null ? 0 : Math.min(100, Math.round((value / target) * 100)));

function day(date: string, trendKg: number, waterMl: number, food: { kcal: number; proteinG: number; carbsG?: number; fatG?: number } | null, workout: string | null = null): PulseDay {
  const proteinPercent = percent(food?.proteinG ?? null, goal.proteinG);
  const waterPercent = percent(waterMl, goal.waterMl);
  const parts = [...(workout ? [100] : []), proteinPercent, waterPercent];
  return {
    date, trendKg, waterMl, goal,
    intake: { nutrition: food && { carbsG: 210, fatG: 66, fiberG: 28, ...food }, missing: [] },
    workouts: workout ? [{ sessionId: Number(date.slice(-2)), name: workout, status: "FINISHED", totals: { doneSets: 16, totalSets: 16, effectiveSets: 14, volumeKg: 11_820 } }] : [],
    progress: { workoutPercent: workout ? 100 : null, proteinPercent, waterPercent, scorePercent: Math.round(parts.reduce((sum, part) => sum + part, 0) / parts.length) },
  };
}

const today: PulseDay = {
  ...day(TODAY, 80.08, 1750, { kcal: 1010, proteinG: 87, carbsG: 100, fatG: 28, fiberG: 14 }),
  workouts: [{ sessionId: 25, name: "Pull B · Costas e Bíceps", status: "IN_PROGRESS", totals: { doneSets: 3, totalSets: 13, effectiveSets: 3, volumeKg: 1980 } }],
  progress: { workoutPercent: 23, proteinPercent: 53, waterPercent: 58, scorePercent: 45 },
};

const bandOf = (value: number): RecoveryBand => (value <= 35 ? "FATIGUED" : value <= 79 ? "RECOVERING" : "READY");
const muscle = (group: MuscleGroup, recoveryPercent: number, equivalentSets: number, windowHours: number, hoursAgo: number, sessionName: string): MuscleRecovery => ({
  muscle: group, recoveryPercent, band: bandOf(recoveryPercent),
  session: { sessionId: 1, sessionName, equivalentSets, windowHours, trainedAt: new Date(HEALTH_NOW.getTime() - hoursAgo * 3_600_000).toISOString() },
});

export const visualHealth: HealthSummary = {
  date: TODAY,
  days: [
    day("2026-12-19", 80.32, 2500, { kcal: 2240, proteinG: 148 }),
    day("2026-12-20", 80.28, 1800, null),
    day("2026-12-21", 80.22, 2900, { kcal: 2180, proteinG: 166 }, "Pernas A"),
    day("2026-12-22", 80.16, 2650, { kcal: 2120, proteinG: 158 }),
    day("2026-12-23", 80.06, 1250, { kcal: 2195, proteinG: 172 }, "Pull A"),
    day("2026-12-24", 80, 2750, { kcal: 2380, proteinG: 164 }, "Push A"),
    today,
  ],
  average: { days: 6, loggedDays: 5, nutrition: { kcal: 2223, proteinG: 161.6, carbsG: 210, fatG: 66, fiberG: 28 }, missing: [] },
  nextWorkout: { routineId: 1, workoutId: 2, name: "Pull B · Costas e Bíceps", day: null, exercises: 4, sets: 13 },
  recovery: { calculatedAt: HEALTH_NOW.toISOString(), muscles: [
    muscle("CHEST", 25, 12, 72, 18, "Push A"), muscle("BACK", 88, 10, 66, 58, "Pull A"), muscle("SHOULDERS", 44, 6, 54, 18, "Push A"),
    muscle("BICEPS", 92, 5, 51, 58, "Pull A"), muscle("TRICEPS", 38, 4.5, 48, 18, "Push A"), muscle("QUADS", 100, 10, 66, 96, "Pernas A"),
    muscle("HAMSTRINGS", 100, 8, 60, 96, "Pernas A"), muscle("GLUTES", 100, 6, 54, 96, "Pernas A"), muscle("CALVES", 100, 4, 48, 96, "Pernas A"),
    muscle("CORE", 82, 4, 48, 39, "Pull A"),
  ] },
  latestWeight: { id: 5, version: 0, weighedOn: TODAY, weightKg: 80.8, trendKg: 80.08, note: "Jantar salgado" },
  weeklyPace: { status: "AVAILABLE", changeKg: -0.28 },
};

const blankDay = (date: string): PulseDay => ({
  date, trendKg: null, waterMl: null, goal: null, intake: { nutrition: null, missing: [] }, workouts: [],
  progress: { workoutPercent: null, proteinPercent: null, waterPercent: null, scorePercent: null },
});
/** An account that has recorded nothing and has no goals. */
export const blankHealth: HealthSummary = {
  date: TODAY,
  days: visualHealth.days.map(({ date }) => blankDay(date)),
  average: { days: 6, loggedDays: 0, nutrition: null, missing: [] },
  nextWorkout: null,
  recovery: { calculatedAt: HEALTH_NOW.toISOString(), muscles: visualHealth.recovery.muscles.map((item) => ({ ...item, recoveryPercent: 100, band: "READY", session: null })) },
  latestWeight: null,
  weeklyPace: { status: "INSUFFICIENT_DATA", changeKg: null },
};
/** A day of rest: a partial sum, more calories than the goal, and the next workout on Monday. */
export const restHealth: HealthSummary = {
  ...visualHealth,
  days: [...visualHealth.days.slice(0, 6), {
    ...today, workouts: [], intake: { nutrition: { kcal: 2460, proteinG: 171, carbsG: 262, fatG: null, fiberG: null }, missing: ["FAT", "FIBER"] },
    progress: { workoutPercent: null, proteinPercent: 100, waterPercent: 58, scorePercent: 79 },
  }],
  nextWorkout: { routineId: 1, workoutId: 3, name: "Push B", day: "2026-12-28", exercises: 5, sets: 17 },
};

export const visualPlan: HealthPlan = {
  weightKg: 80.5, calculatedOn: TODAY, expenditureKcal: 2710, suggestedKcal: 2430, minimumApplied: false, kcal: 2430, proteinG: 153,
  carbsG: 317, fatG: 61, fiberG: 34, waterMl: 3000, expectedWeeklyChangeKg: -0.25, weeksToTarget: 18,
};
export const completeProfile: HealthProfile = {
  status: "COMPLETE", version: 1, plan: visualPlan,
  profile: { sex: "MALE", birthDate: "1995-06-15", heightCm: 175, activityLevel: "MODERATE", goal: "LOSE", targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: null },
};
export const newProfile: HealthProfile = { status: "NOT_STARTED", version: 0, profile: null, plan: null };
export const dismissedProfile: HealthProfile = { ...newProfile, status: "DISMISSED", version: 1 };

interface HealthRoutes {
  summary?: HealthSummary;
  profile?: HealthProfile;
  plan?: HealthPlan;
  /** Every request waits for ever. */
  hold?: boolean;
  /** Every request loses the connection. */
  fail?: boolean;
}

/** Answers the Resumo of Saúde and turns the context on, which the visual server has off as production does. */
export async function routeHealth(page: Page, { summary = visualHealth, profile = completeProfile, plan = visualPlan, hold = false, fail = false }: HealthRoutes = {}) {
  await page.clock.setFixedTime(HEALTH_NOW);
  await page.route("**/src/lib/features.ts*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "export const HEALTH_ENABLED = true;" }));

  let current = profile;
  // The menu shows the workout under way on every tab.
  const live = summary.days.flatMap(({ workouts }) => workouts).find(({ status }) => status === "IN_PROGRESS");
  const session: WorkoutSession | null = live ? {
    id: live.sessionId, version: 3, name: live.name, workoutId: 2, routineId: 1, status: "IN_PROGRESS", totals: live.totals, exercises: [],
    startedAt: new Date(HEALTH_NOW.getTime() - 1_124_000).toISOString(), finishedAt: null,
  } : null;
  const answers: Record<string, (route: Route) => unknown> = {
    "GET /summary": () => summary,
    "GET /profile": () => current,
    "GET /workouts/sessions/current": () => ({ session }),
    "PUT /profile/invite-dismissal": () => (current = dismissedProfile),
    "PUT /profile": () => (current = completeProfile),
    "POST /profile/plan-preview": (route) => {
      const { manualKcal } = route.request().postDataJSON() as HealthProfileInput;
      return manualKcal ? { ...plan, kcal: manualKcal, minimumApplied: false } : plan;
    },
    "POST /weights/preview": (route) => {
      const { weightKg } = route.request().postDataJSON() as HealthWeightInput;
      const previous: HealthWeight = { id: 4, version: 0, weighedOn: "2026-12-24", weightKg: 79.8, trendKg: 80, note: "Em jejum" };
      return { weighedOn: TODAY, previous, trendKg: Math.round((80 + 0.1 * (weightKg - 80)) * 100) / 100 };
    },
  };
  await page.route("**/visual-api/health/**", async (route) => {
    if (hold) return;
    if (fail) return route.abort("connectionfailed");
    const request = route.request();
    const answer = answers[`${request.method()} ${new URL(request.url()).pathname.replace("/visual-api/health", "")}`];
    return answer ? route.fulfill({ json: answer(route) }) : route.fallback();
  });
}
