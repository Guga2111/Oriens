import { agoLabel } from '@/lib/entertainment-summary';
import { dayAndMonth, formatInt, formatTyped } from '@/lib/health';
import { productNow } from '@/lib/product-time';
import type {
  Equipment, Exercise, ExerciseProgress, ExerciseRef, LastSet, MuscleGroup, Routine, RoutineMode, RoutineTemplate, RoutineWorkout, SessionExercise,
  SessionSummary, SetType, SetValues, WorkoutSession, WorkoutSet, WorkoutTotals,
} from '@/types/health';

export const EQUIPMENT: Record<Equipment, string> = {
  MACHINE: 'Máquina', DUMBBELL: 'Halter', BARBELL: 'Barra', CABLE: 'Cabo', BODYWEIGHT: 'Peso corporal', KETTLEBELL: 'Kettlebell',
  BAND: 'Elástico', OTHER: 'Outro',
};
export const ROUTINE_MODES: Record<RoutineMode, string> = { SEQUENTIAL: 'Rotação sequencial', FIXED_DAYS: 'Dias fixos' };
/** By ISO day, 1 for Monday. */
export const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((label, index) => ({ day: index + 1, label }));
export const weekdayNames = (days: readonly number[]) => WEEKDAYS.filter(({ day }) => days.includes(day)).map(({ label }) => label);

/** Limits of the API. */
export const KG_MAX = 999;
export const REPS_MAX = 100;
export const RIR_MAX = 5;
export const MAX_WORKOUTS = 14;
export const MAX_ROUTINE_EXERCISES = 30;
export const MAX_SESSION_EXERCISES = 50;
export const MAX_SETS = 50;

export const FREE_WORKOUT = 'Treino livre';
export const LIVE_PATH = '/health/workouts/live';

/** The id of an exercise is unique within its source only. */
export const refKey = ({ source, id }: ExerciseRef) => `${source}:${id}`;
export const sameExercise = (a: ExerciseRef, b: ExerciseRef) => refKey(a) === refKey(b);
/** "Pull B — Costas e Bíceps" or "Pull B · Costas e Bíceps" is "Pull B". */
export const shortName = (workout: string) => workout.split(/ [—·] /)[0];
export const plural = (count: number, one: string, many: string) => `${formatInt(count)} ${count === 1 ? one : many}`;
export const exerciseCount = (count: number) => plural(count, 'exercício', 'exercícios');
export const setCount = (count: number) => plural(count, 'série', 'séries');

/** "31:05", or "1:02:03" from one hour on. */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
export const secondsBetween = (start: string, end: string | number) =>
  Math.max(0, Math.floor(((typeof end === 'number' ? end : Date.parse(end)) - Date.parse(start)) / 1000));

export const repsRange = ({ repsMin, repsMax }: { repsMin: number; repsMax: number }) => (repsMin === repsMax ? `${repsMin}` : `${repsMin}–${repsMax}`);
export const planOf = (plan: { sets: number; repsMin: number; repsMax: number }) => `${plan.sets}×${repsRange(plan)}`;
export const setText = ({ weightKg, reps }: { weightKg: number; reps: number }) => `${formatWeight(weightKg)}kg × ${reps}`;
/** "70" or "72,5": only the decimals there are. */
export const formatWeight = (kg: number) => kg.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** A day in the product's time zone: "hoje", "ontem", "há 5 dias" or, from 30 days on, "24 nov". */
export const trainedOn = (instant: string, now = new Date()) => agoLabel(productNow(new Date(instant)).date, productNow(now).date);
/** "24 dez · 18:10", in the product's time zone. */
export function trainedAt(instant: string): string {
  const { date, time } = productNow(new Date(instant));
  return `${dayAndMonth(date)} · ${time.slice(0, 5)}`;
}

export const worksMuscle = (exercise: Exercise, muscle: MuscleGroup) =>
  exercise.primaryMuscle === muscle || exercise.secondaryMuscles.includes(muscle);

export type ExerciseRecord = { weightKg: number; estimatedOneRepMaxKg: number; reps: number | null };
/** The heaviest set of each exercise, with its repetitions when it is one of the period. */
export function recordsOf(progress: ExerciseProgress[]): Map<string, ExerciseRecord> {
  return new Map(progress.flatMap(({ exercise, best, sessions }) => {
    if (!best) return [];
    const reps = sessions.flatMap(session => session.sets).filter(set => set.weightKg === best.weightKg).map(set => set.reps);
    return [[refKey(exercise), { ...best, reps: reps.length ? Math.max(...reps) : null }] as const];
  }));
}
export const recordText = ({ weightKg, reps }: ExerciseRecord) => `${formatWeight(weightKg)} kg${reps === null ? '' : ` × ${reps}`}`;

export const routineInUse = (routines: Routine[] | undefined) => routines?.find(({ active }) => active) ?? routines?.[0];
/** The workout that comes next in a routine, or the first one of it. */
export const upcoming = ({ workouts, next }: Routine) => workouts.find(({ id }) => id === next?.workoutId) ?? workouts[0];

export type WorkoutStatus = 'LIVE' | 'DONE' | 'TODAY' | 'NEXT' | null;
/** What to say about a workout of the active routine today. */
export function workoutStatus(workout: RoutineWorkout, routine: Routine, live: WorkoutSession | null, now = new Date()): WorkoutStatus {
  if (live?.workoutId === workout.id) return 'LIVE';
  const today = productNow(now).date;
  const doneToday = (candidate: RoutineWorkout) => candidate.lastStartedAt !== null && productNow(new Date(candidate.lastStartedAt)).date === today;
  if (doneToday(workout)) return 'DONE';
  if (routine.next?.workoutId !== workout.id) return null;
  return routine.next.day === today || (routine.next.day === null && !routine.workouts.some(doneToday)) ? 'TODAY' : 'NEXT';
}
export const STATUS_LABEL: Record<Exclude<WorkoutStatus, null>, string> = { LIVE: 'Em andamento', DONE: 'Feito', TODAY: 'Hoje', NEXT: 'Próximo' };

/** What `last` had for the same set: the same position among the warm-ups or among the others, or the last of them. */
export function lastSetFor(sets: readonly WorkoutSet[], index: number, last: readonly LastSet[]): LastSet | null {
  const warmup = sets[index].type === 'WARMUP';
  const same = last.filter(set => (set.type === 'WARMUP') === warmup);
  const position = sets.slice(0, index).filter(set => (set.type === 'WARMUP') === warmup).length;
  return same[Math.min(position, same.length - 1)] ?? null;
}

/** The weight to offer in a set that has none yet: the one of the nearest set before it. */
export function offeredKg(sets: readonly SetValues[], index: number): number | null {
  for (let i = index; i >= 0; i--) if (sets[i].weightKg !== null) return sets[i].weightKg;
  return null;
}

/** The session as the person sees it: what is still to be saved goes over what the API has. */
export const withPending = (session: WorkoutSession, pending: ReadonlyMap<number, { edits: Partial<SetValues> }>): SessionExercise[] =>
  session.exercises.map(exercise => ({ ...exercise, sets: exercise.sets.map(set => ({ ...set, ...pending.get(set.id)?.edits })) }));
export const isComplete = ({ sets }: Pick<SessionExercise, 'sets'>) => sets.every(({ done }) => done);

export const isEffective = (set: Pick<SetValues, 'type' | 'done'>) => set.done && set.type !== 'WARMUP';
export function totalsOf(exercises: readonly { sets: readonly SetValues[] }[]): WorkoutTotals {
  const sets = exercises.flatMap(exercise => exercise.sets);
  const effective = sets.filter(isEffective);
  return {
    doneSets: sets.filter(set => set.done).length,
    totalSets: sets.length,
    effectiveSets: effective.length,
    volumeKg: effective.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
  };
}

/** What the done sets count for each muscle, the most worked first: a whole set for the main one and half for the others. */
export function muscleSets(exercises: readonly SessionExercise[]): { muscle: MuscleGroup; sets: number }[] {
  const sum = new Map<MuscleGroup, number>();
  for (const { exercise, sets } of exercises) {
    const count = sets.filter(isEffective).length;
    if (!count) continue;
    sum.set(exercise.primaryMuscle, (sum.get(exercise.primaryMuscle) ?? 0) + count);
    for (const muscle of exercise.secondaryMuscles) sum.set(muscle, (sum.get(muscle) ?? 0) + count / 2);
  }
  return [...sum].map(([muscle, count]) => ({ muscle, sets: count })).sort((a, b) => b.sets - a.sets);
}

/** The difference of volume in the sets that have the same one of the last time; null with nothing to compare. */
export function volumeGain(exercises: readonly SessionExercise[]): number | null {
  const gains = exercises.flatMap(({ sets, last }) => sets.flatMap((set, index) => {
    const before = isEffective(set) && last ? last.sets.filter(({ type }) => type !== 'WARMUP') : [];
    const position = sets.slice(0, index).filter(({ type }) => type !== 'WARMUP').length;
    const previous = before[position];
    return previous ? [(set.weightKg ?? 0) * (set.reps ?? 0) - previous.weightKg * previous.reps] : [];
  }));
  return gains.length ? gains.reduce((sum, gain) => sum + gain, 0) : null;
}

export type NewRecord = { setId: number; exercise: string; weightKg: number; reps: number; previousKg: number };
/**
 * What to say of a set that has just been marked. A heavier one celebrates, and one with a higher estimated 1RM only
 * tells. In the first session of an exercise every set would be a record, so nothing is said.
 */
export function recordOf(exercise: SessionExercise, set: WorkoutSet): { celebrate: NewRecord } | { oneRepMaxKg: number } | null {
  const { record } = set;
  if (!record || !exercise.bestBefore || record.previousKg === null) return null;
  if (record.type === 'ESTIMATED_ONE_REP_MAX') return { oneRepMaxKg: record.valueKg };
  if (record.type !== 'WEIGHT') return null;
  return { celebrate: { setId: set.id, exercise: exercise.exercise.name, weightKg: record.valueKg, reps: set.reps ?? 0, previousKg: record.previousKg } };
}

export const beatRecord = (set: WorkoutSet) => set.record !== null && set.record.type !== 'FIRST';

/**
 * Two answers about a session may arrive out of order. The versions only grow, so the newest list of exercises stays, and
 * in it the newest of each set; with the same version the new answer counts, because another set may change its record.
 */
export function newestSession(known: WorkoutSession | undefined, incoming: WorkoutSession): WorkoutSession {
  if (!known || known.id !== incoming.id) return incoming;
  if (known.version > incoming.version) return known;
  const sets = new Map(known.exercises.flatMap(exercise => exercise.sets).map(set => [set.id, set]));
  return {
    ...incoming,
    exercises: incoming.exercises.map(exercise => ({
      ...exercise,
      sets: exercise.sets.map(set => { const before = sets.get(set.id); return before && before.version > set.version ? before : set; }),
    })),
  };
}

export const historyLine = ({ startedAt, finishedAt, totals }: SessionSummary) =>
  `${Math.max(1, Math.round(secondsBetween(startedAt, finishedAt) / 60))} min · ${formatInt(totals.volumeKg)} kg · ${setCount(totals.effectiveSets)}`;
/** The heaviest news of a session: the last record, as in "Supino reto: 80 kg × 9". */
export function recordLine({ records }: SessionSummary): string | null {
  const last = records.filter(({ record }) => record.type === 'WEIGHT').pop() ?? records[records.length - 1];
  return last ? `${last.exerciseName}: ${formatWeight(last.weightKg)} kg × ${last.reps} (1RM ${formatTyped(last.estimatedOneRepMaxKg)} kg)` : null;
}

export type DraftWorkout = { key: string; id?: number; name: string; weekdays: number[]; exercises: DraftExercise[] };
export type DraftExercise = { exercise: Exercise; sets: number; repsMin: number; repsMax: number };
export type RoutineDraft = { name: string; mode: RoutineMode; workouts: DraftWorkout[] };

const draftOf = (source: { name: string; mode: RoutineMode; workouts: { id?: number; name: string; weekdays: number[]; exercises: DraftExercise[] }[] }): RoutineDraft => ({
  name: source.name,
  mode: source.mode,
  workouts: source.workouts.map(({ id, name, weekdays, exercises }) => ({
    key: crypto.randomUUID(), ...(id !== undefined && { id }), name, weekdays,
    exercises: exercises.map(({ exercise, sets, repsMin, repsMax }) => ({ exercise, sets, repsMin, repsMax })),
  })),
});
/** A routine or a template as the start of a form. A template has no ids, so all of it is new. */
export const routineDraft = (source: Routine | RoutineTemplate): RoutineDraft => draftOf(source);
export const blankDraft = (): RoutineDraft => ({ name: '', mode: 'SEQUENTIAL', workouts: [{ key: crypto.randomUUID(), name: 'Treino A', weekdays: [], exercises: [] }] });

const LETTERS = 'ABCDEFGHIJKLMN';
/** The first letter that no workout has: "Treino C". */
export const nextWorkoutName = (workouts: readonly { name: string }[]) =>
  `Treino ${[...LETTERS].find(letter => !workouts.some(({ name }) => shortName(name) === `Treino ${letter}`)) ?? workouts.length + 1}`;

export const isWarmup = (type: SetType) => type === 'WARMUP';
