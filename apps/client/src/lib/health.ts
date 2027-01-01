import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { parseLocalDate } from '@/lib/date';
import type {
  ActivityLevel, HealthSummary, MuscleGroup, MuscleRecovery, NextWorkout, Nutrient, PulseDay, RecoveryBand, DayWorkout, WeightGoal,
} from '@/types/health';

const decimals = (digits: number, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits, ...options }).format;

export const NO_RECORD = 'Sem registro';

export const formatInt = decimals(0);
/** As on a scale: 80,8. */
export const formatKg = decimals(1);
/** A weight as it was typed, with one or two decimal places. */
export const formatTyped = decimals(1, { maximumFractionDigits: 2 });
/** The trend moves little from one day to the next: 80,08. */
export const formatTrend = decimals(2);
export const formatChange = decimals(2, { signDisplay: 'exceptZero' });
const upTo2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format;
export const formatPace = upTo2;
export const formatLiters = (ml: number) => `${upTo2(ml / 1000)} L`;

/** A number typed the Brazilian way; NaN when it is not one. */
export const toNumber = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : NaN);

export const MIN_KG = 30;
export const MAX_KG = 250;
/** The nearest mark of the ruler, one every 0.1 kg. */
export const clampKg = (kg: number) => Math.min(MAX_KG, Math.max(MIN_KG, Math.round(kg * 10) / 10));
/** The weight typed, with up to two decimal places; null when it is empty or out of the range. */
export function parseKg(text: string): number | null {
  const kg = Math.round(toNumber(text) * 100) / 100;
  return kg >= MIN_KG && kg <= MAX_KG ? kg : null;
}
/** How a weight compares with the last one, without calling either of them good or bad. */
export function compareWeights(kg: number | null, last: number | null): string {
  if (last === null) return 'Sua primeira pesagem';
  if (kg === null) return `Última: ${formatKg(last)} kg`;
  const difference = Math.round((kg - last) * 10) / 10;
  if (difference === 0) return `Igual à última, ${formatKg(last)} kg`;
  return `${formatKg(Math.abs(difference))} kg ${difference < 0 ? 'a menos' : 'a mais'} que a última`;
}

const formatDay = (date: string, pattern: string) => format(parseLocalDate(date)!, pattern, { locale: ptBR });
/** "25 dez". */
export const dayAndMonth = (date: string) => formatDay(date, 'd MMM');
/** "sex". */
export const weekday = (date: string) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][parseLocalDate(date)!.getDay()];
export const dayOfMonth = (date: string) => formatDay(date, 'd');
/** "sexta-feira, 25 de dezembro", for screen readers. */
export const longDay = (date: string) => formatDay(date, "EEEE, d 'de' MMMM");

/**
 * The tabs of Saúde and where each one is. Null while its screen does not exist, and then nothing links to it; the task
 * that delivers a screen puts its address here and its item in `app-contexts`.
 */
export const HEALTH_TABS: Record<'summary' | 'workouts' | 'diet' | 'evolution', string | null> = {
  summary: '/health', workouts: '/health/workouts', diet: '/health/nutrition', evolution: null,
};
export type HealthTab = keyof typeof HEALTH_TABS;

export const ACTIVITY_LEVELS: { value: ActivityLevel; label: string; hint: string }[] = [
  { value: 'SEDENTARY', label: 'Pouca', hint: 'Dia sentado, quase sem exercício' },
  { value: 'LIGHT', label: 'Leve', hint: '1 a 2 treinos por semana' },
  { value: 'MODERATE', label: 'Moderada', hint: '3 a 5 treinos por semana' },
  { value: 'HIGH', label: 'Alta', hint: '6 ou mais treinos, ou trabalho físico' },
];
export const WEIGHT_GOALS: { value: WeightGoal; label: string }[] = [
  { value: 'LOSE', label: 'Perder' }, { value: 'MAINTAIN', label: 'Manter' }, { value: 'GAIN', label: 'Ganhar' },
];

export const MUSCLES: Record<MuscleGroup, string> = {
  CHEST: 'Peito', BACK: 'Costas', SHOULDERS: 'Ombros', BICEPS: 'Bíceps', TRICEPS: 'Tríceps', QUADS: 'Quadríceps',
  HAMSTRINGS: 'Posteriores', GLUTES: 'Glúteos', CALVES: 'Panturrilhas', CORE: 'Core',
};
/** `range` is of the whole percentage, as the API rounds it. */
export const RECOVERY_BANDS: Record<RecoveryBand, { label: string; range: string }> = {
  FATIGUED: { label: 'Fatigado', range: '0–35%' },
  RECOVERING: { label: 'Em recuperação', range: '36–79%' },
  READY: { label: 'Pronto', range: '80–100%' },
};

const NUTRIENTS: Record<Nutrient, string> = { PROTEIN: 'proteína', CARBS: 'carboidrato', FAT: 'gordura', FIBER: 'fibras' };
/** Says which sums are lower than the real ones, or null when all of them are whole. */
export const missingNote = (missing: readonly Nutrient[]) => missing.length === 0 ? null
  : `Soma parcial de ${missing.map(nutrient => NUTRIENTS[nutrient]).join(', ')}: algum alimento não informa.`;

/** The same about one food, which is not a sum. */
export const unknownNote = (missing: readonly Nutrient[]) => missing.length === 0 ? null
  : `A fonte não informa ${missing.map(nutrient => NUTRIENTS[nutrient]).join(', ')}.`;

const lastOf = <T,>(items: readonly T[]): T | undefined => items[items.length - 1];
const liveOf = (workouts: DayWorkout[]) => lastOf(workouts.filter(workout => workout.status === 'IN_PROGRESS'));

export type WorkoutToday =
  | { state: 'LIVE' | 'DONE'; workout: DayWorkout }
  | { state: 'PLANNED' | 'LATER'; next: NextWorkout }
  | { state: 'NONE' };

/**
 * The workout to show today: the one under way, even if it began on an earlier day; the last one done today; the one of
 * today or of a rotation, which has no date; or the next one, on a day of rest.
 */
export function workoutToday({ days, date, nextWorkout }: Pick<HealthSummary, 'days' | 'date' | 'nextWorkout'>): WorkoutToday {
  const live = liveOf(days.flatMap(day => day.workouts));
  if (live) return { state: 'LIVE', workout: live };
  const done = lastOf(lastOf(days)?.workouts ?? []);
  if (done) return { state: 'DONE', workout: done };
  if (!nextWorkout) return { state: 'NONE' };
  return { state: nextWorkout.day === null || nextWorkout.day === date ? 'PLANNED' : 'LATER', next: nextWorkout };
}

export type GoalKey = 'workout' | 'protein' | 'water';
export type GoalProgress = { key: GoalKey; label: string; percent: number | null; value: string; detail: string };

function workoutProgress(day: PulseDay, isToday: boolean, next: NextWorkout | null): Omit<GoalProgress, 'key' | 'label' | 'percent'> {
  const workout = liveOf(day.workouts) ?? lastOf(day.workouts);
  if (workout) return {
    value: workout.name,
    detail: workout.status === 'IN_PROGRESS' ? `${workout.totals.doneSets} de ${workout.totals.totalSets} séries` : 'Feito',
  };
  if (day.progress.workoutPercent !== null) return { value: next?.name ?? 'Treino', detail: 'Previsto para hoje' };
  return isToday ? { value: 'Sem treino', detail: 'Não entra na média' } : { value: 'Descanso', detail: 'Não entra na média' };
}

/** The three goals of a day, as the API measured them. What nobody recorded says so instead of showing zero. */
export function dayGoals(day: PulseDay, isToday: boolean, next: NextWorkout | null): GoalProgress[] {
  const protein = day.intake.nutrition?.proteinG ?? null;
  return [
    { key: 'workout', label: 'Treino', percent: day.progress.workoutPercent, ...workoutProgress(day, isToday, next) },
    {
      key: 'protein', label: 'Proteína', percent: day.progress.proteinPercent,
      value: protein === null ? NO_RECORD : `${formatInt(protein)} g`,
      detail: day.goal ? `Meta de ${formatInt(day.goal.proteinG)} g` : 'Sem meta',
    },
    {
      key: 'water', label: 'Água', percent: day.progress.waterPercent,
      value: day.waterMl === null ? NO_RECORD : formatLiters(day.waterMl),
      detail: day.goal ? `Meta de ${formatLiters(day.goal.waterMl)}` : 'Sem meta',
    },
  ];
}

export const didTrain = (day: PulseDay) => day.workouts.some(workout => workout.status === 'FINISHED');

/** A day of the week in words, in place of its bar, its check and its short name. */
export function describeDay(day: PulseDay): string {
  const { scorePercent } = day.progress;
  return `${longDay(day.date)}: ${scorePercent === null ? 'sem metas para medir' : `${scorePercent}% das metas`}${didTrain(day) ? ', treinou' : ''}`;
}

const HOUR_MS = 3_600_000;
/** Whole hours until the muscle is at 100%, counted from the instant of the calculation; 0 when it already is. */
export function hoursToRecover(muscle: MuscleRecovery, calculatedAt: string): number {
  if (!muscle.session || muscle.recoveryPercent >= 100) return 0;
  const end = Date.parse(muscle.session.trainedAt) + muscle.session.windowHours * HOUR_MS;
  return Math.max(0, Math.ceil((end - Date.parse(calculatedAt)) / HOUR_MS));
}

/** Round marks that cover the values, at most `max` of them. */
export function niceTicks(values: number[], steps: number[], max: number): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const marks = (step: number) => {
    const from = Math.floor(low / step);
    const to = Math.max(from + 1, Math.ceil(high / step));
    return Array.from({ length: to - from + 1 }, (_, index) => (from + index) * step);
  };
  return marks(steps.find(step => marks(step).length <= max) ?? steps[steps.length - 1]);
}
