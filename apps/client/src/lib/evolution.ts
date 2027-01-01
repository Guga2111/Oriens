import { addDays, differenceInCalendarDays, startOfWeek, subMonths, subWeeks, subYears } from 'date-fns';
import { MUSCLES, dayAndMonth, formatChange, formatInt, formatKg, formatTrend, formatTyped, longDay } from '@/lib/health';
import { productDate } from '@/lib/product-time';
import { dateKey } from '@/lib/statistics';
import { formatWeight, plural, refKey } from '@/lib/workout';
import type { EvolutionPoint, EvolutionSession, ExerciseProgress, HealthEvolution, HealthProfile, RecordPoint } from '@/types/health';
import type { Interval } from '@/types/statistics';

export const EVOLUTION_PERIODS = ['14d', '30d', '90d', '6m', '1a'] as const;
export type EvolutionPeriod = (typeof EVOLUTION_PERIODS)[number];
export const DEFAULT_PERIOD: EvolutionPeriod = '30d';
export const readPeriod = (text: string | null): EvolutionPeriod => EVOLUTION_PERIODS.find(period => period === text) ?? DEFAULT_PERIOD;

/** The days of a period, both ends included. `today` is the one of the API. One year is 365 or 366 days, the most that the API reads. */
export function periodRange(period: EvolutionPeriod, today: string): Interval {
  const end = productDate(today);
  const before = { '14d': addDays(end, -14), '30d': addDays(end, -30), '90d': addDays(end, -90), '6m': subMonths(end, 6), '1a': subYears(end, 1) }[period];
  return { startDate: dateKey(addDays(before, 1)), endDate: today };
}

export const MAP_WEEKS = 52;
/** Whole weeks from Monday, the last one being the week of today. It always fits in the period of one year. */
export const mapRange = (today: string): Interval =>
  ({ startDate: dateKey(subWeeks(startOfWeek(productDate(today), { weekStartsOn: 1 }), MAP_WEEKS - 1)), endDate: today });

/** "24 dez", with the year when it is not the one of the last day. */
export const dayIn = (date: string, endDate: string) => `${dayAndMonth(date)}${date.slice(0, 4) === endDate.slice(0, 4) ? '' : ` ${date.slice(0, 4)}`}`;

/** A volume in the unit that fits it: "850 kg" or "11,8 t". */
export const formatLoad = (kg: number) => (kg < 1000 ? `${formatInt(kg)} kg` : `${formatKg(kg / 1000)} t`);

/**
 * How many weeks there are to divide by. They count from the first workout of the period, which the screen says, so the
 * days before someone began do not lower the average. Less than one week counts as one.
 */
export function trainingWeeks(sessions: readonly EvolutionSession[], endDate: string): { since: string; weeks: number } | null {
  if (!sessions.length) return null;
  const since = sessions.reduce((first, { date }) => (date < first ? date : first), sessions[0].date);
  return { since, weeks: Math.max(1, (differenceInCalendarDays(productDate(endDate), productDate(since)) + 1) / 7) };
}
export const totalVolume = (sessions: readonly EvolutionSession[]) => sessions.reduce((sum, { volumeKg }) => sum + volumeKg, 0);

const byDate = (sessions: readonly EvolutionSession[]) => {
  const days = new Map<string, EvolutionSession[]>();
  for (const session of sessions) days.set(session.date, [...(days.get(session.date) ?? []), session]);
  return days;
};

/** What a day of the chart shows. Absence is said, never drawn as zero. */
export type ChartDay = EvolutionPoint & { kcal: number | null; sessions: EvolutionSession[] };
export function chartDays({ points, sessions }: Pick<HealthEvolution, 'points' | 'sessions'>): ChartDay[] {
  const done = byDate(sessions);
  return points.map(point => ({ ...point, kcal: point.intake.nutrition?.kcal ?? null, sessions: done.get(point.date) ?? [] }));
}
export const sessionNames = (sessions: readonly EvolutionSession[]) => sessions.map(({ name }) => name).join(' e ');

/** The day in words, for who does not see the chart. Today is not over, so its calories are the ones so far. */
export function describeChartDay(day: ChartDay, isToday = false): string {
  return [
    `${longDay(day.date)}: tendência ${day.trendKg === null ? 'sem registro' : `${formatTrend(day.trendKg)} kg`}`,
    `balança ${day.weightKg === null ? 'sem registro' : `${formatTyped(day.weightKg)} kg`}`,
    `calorias ${day.kcal === null ? 'sem registro' : `${formatInt(day.kcal)} kcal${isToday ? ' até agora' : ''}`}${day.goalKcal === null ? ', sem meta' : `, meta de ${formatInt(day.goalKcal)}`}`,
    day.volumeKg === null ? 'sem treino' : `treino ${sessionNames(day.sessions)}, volume de ${formatLoad(day.volumeKg)}`,
  ].join('; ');
}

/** Whether the value of a day has none beside it. A line needs two, so such a day is drawn as a dot. */
export const isAlone = (values: readonly (number | null)[], index: number) =>
  values[index] !== null && (values[index - 1] ?? null) === null && (values[index + 1] ?? null) === null;

/** How far the weight came from where it was when the goals were made. Null without a target. */
export function goalProgress({ profile, plan }: HealthProfile, trendKg: number): { percent: number; movedKg: number; missingKg: number } | null {
  if (!profile || !plan || profile.targetWeightKg === null) return null;
  const direction = profile.goal === 'GAIN' ? 1 : -1;
  const pathKg = (profile.targetWeightKg - plan.weightKg) * direction;
  const missingKg = Math.max(0, (profile.targetWeightKg - trendKg) * direction);
  const movedKg = trendKg - plan.weightKg;
  const percent = missingKg === 0 ? 100 : pathKg <= 0 ? 0 : Math.min(99, Math.max(0, Math.floor((movedKg * direction * 100) / pathKg)));
  return { percent, movedKg, missingKg };
}

const mostly = (part: number, whole: number) => part * 2 >= whole;
const inKg = (kg: number) => `${formatTrend(kg)} kg`;

function weightStory({ weight, points }: HealthEvolution): string {
  if (!weight.latest) return 'Nenhuma pesagem registrada, então ainda não há tendência.';
  const known = points.flatMap(({ date, trendKg }) => (trendKg === null ? [] : [{ date, trendKg }]));
  if (!known.length) return 'Nenhuma pesagem até o fim deste período.';
  const first = known[0];
  const last = known[known.length - 1];
  const pace = weight.weeklyPace.status === 'INSUFFICIENT_DATA' || weight.weeklyPace.changeKg === null
    ? 'Ainda faltam pesagens para calcular o ritmo da semana.'
    : `Na última semana, ${formatChange(weight.weeklyPace.changeKg)} kg.`;
  if (weight.changeKg === null) return `A tendência começou em ${dayAndMonth(first.date)}, depois do início do período, e está em ${inKg(last.trendKg)}. ${pace}`;
  if (weight.changeKg === 0) return `A tendência terminou igual ao começo, em ${inKg(last.trendKg)}. ${pace}`;
  return `A tendência foi de ${inKg(first.trendKg)} para ${inKg(last.trendKg)} (${formatChange(weight.changeKg)} kg). ${pace}`;
}

function foodStory({ average, goals }: HealthEvolution): string {
  const { days, loggedDays, nutrition } = average;
  if (!nutrition || loggedDays === 0) return 'Nenhum dia encerrado com refeição confirmada, então não há média.';
  const logged = `${loggedDays} de ${plural(days, 'dia', 'dias')}`;
  const mean = `Média de ${formatInt(nutrition.kcal)} kcal`;
  if (!mostly(loggedDays, days)) return `${mean} em ${logged}. São poucos registros: a média vale só para esses dias.`;
  const targets = goals.map(({ kcal }) => kcal).filter((kcal, index, all) => kcal !== all[index - 1]);
  if (!targets.length) return `${mean} em ${logged} com registro, sem meta definida.`;
  if (targets.length > 1) return `${mean} em ${logged} com registro. A meta mudou no período, de ${formatInt(targets[0])} para ${formatInt(targets[targets.length - 1])} kcal.`;
  const difference = Math.round(nutrition.kcal) - targets[0];
  const compared = difference === 0 ? 'igual à meta' : `${formatInt(Math.abs(difference))} kcal ${difference < 0 ? 'abaixo' : 'acima'} da meta`;
  return `${mean} em ${logged} com registro, ${compared} de ${formatInt(targets[0])}.`;
}

function workoutStory({ sessions, muscles, records }: HealthEvolution): string {
  if (!sessions.length) return 'Nenhum treino concluído no período.';
  const done = `${plural(sessions.length, 'treino concluído', 'treinos concluídos')}, ${formatLoad(totalVolume(sessions))} de volume e ${records.length ? plural(records.length, 'recorde', 'recordes') : 'nenhum recorde'}.`;
  const most = Math.max(0, ...muscles.map(({ equivalentSets }) => equivalentSets));
  if (most === 0) return done;
  const names = muscles.filter(({ equivalentSets }) => equivalentSets === most).map(({ muscle }) => MUSCLES[muscle]);
  return `${done} Mais séries: ${names.join(' e ')} (${formatWeight(most)}).`;
}

/** What was recorded in the period, in the same words for the same data. It names no cause and projects nothing. */
export const periodStory = (evolution: HealthEvolution) => [
  { key: 'weight', title: 'Peso', text: weightStory(evolution) },
  { key: 'food', title: 'Comida', text: foodStory(evolution) },
  { key: 'workout', title: 'Treino', text: workoutStory(evolution) },
] as const;

export const isBlank = ({ points }: Pick<HealthEvolution, 'points'>) =>
  points.every(({ weightKg, trendKg, intake, volumeKg }) => weightKg === null && trendKg === null && intake.nutrition === null && volumeKg === null);

/** How the calories of a day compare with its goal. Today is not over, so it says what is left instead of judging the day. */
export function compareWithGoal({ kcal, goalKcal }: ChartDay, isToday: boolean): string | null {
  if (kcal === null || goalKcal === null) return null;
  const difference = `${formatInt(Math.abs(kcal - goalKcal))} kcal`;
  if (kcal === goalKcal) return isToday ? 'Na meta até agora' : 'Na meta';
  if (kcal > goalKcal) return `${difference} acima ${isToday ? 'até agora' : 'da meta'}`;
  return isToday ? `Restam ${difference} hoje` : `${difference} abaixo da meta`;
}

/** One workout of an exercise. The reps count when it has no load. */
export type ProgressSession = ExerciseProgress['sessions'][number] & { maxReps: number; isRecord: boolean };
export type ProgressEntry = Omit<ExerciseProgress, 'sessions'> & {
  key: string;
  sessions: ProgressSession[];
  /** The ones with load. The API says zero for the 1RM of the others, which have none. */
  loaded: ProgressSession[];
  hasLoad: boolean;
  records: RecordPoint[];
};

/** The exercises with their own records, matched by source and id: the name may have changed, or be of two exercises. */
export function progressEntries({ exercises, records }: Pick<HealthEvolution, 'exercises' | 'records'>): ProgressEntry[] {
  return exercises.map(({ exercise, best, sessions }) => {
    const key = refKey(exercise);
    const own = records.filter(record => refKey(record) === key);
    const all = sessions.map(session => ({
      ...session,
      maxReps: Math.max(...session.sets.map(({ reps }) => reps)),
      isRecord: own.some(({ sessionId }) => sessionId === session.sessionId),
    }));
    const loaded = all.filter(({ weightKg }) => weightKg > 0);
    return { key, exercise, best, records: own, sessions: all, loaded, hasLoad: loaded.length > 0 };
  });
}

export type MapLevel = 0 | 1 | 2 | 3 | 4;
export type MapDay = { date: string; sessions: EvolutionSession[]; volumeKg: number; level: MapLevel };
/** The days that had a workout in the window. The tone is the volume of the day in quarters of the greatest one; without load it is the first. */
export function mapDays(all: readonly EvolutionSession[], { startDate, endDate }: Interval): { days: Map<string, MapDay>; sessions: EvolutionSession[]; greatestKg: number } {
  const sessions = all.filter(({ date }) => date >= startDate && date <= endDate);
  const days = [...byDate(sessions)].map(([date, own]) => ({ date, sessions: own, volumeKg: totalVolume(own) }));
  const greatestKg = Math.max(0, ...days.map(({ volumeKg }) => volumeKg));
  const levelOf = (kg: number) => (kg === 0 ? 1 : Math.min(4, Math.ceil((kg / greatestKg) * 4))) as MapLevel;
  return { sessions, greatestKg, days: new Map(days.map(day => [day.date, { ...day, level: levelOf(day.volumeKg) }])) };
}
export const describeMapDay = (day: MapDay | undefined) =>
  (day ? `${sessionNames(day.sessions)} · ${day.volumeKg === 0 ? 'sem carga' : `${formatLoad(day.volumeKg)} de volume`}` : 'Sem treino');
