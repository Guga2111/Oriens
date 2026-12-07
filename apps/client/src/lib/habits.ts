import type { Habit, HabitSchedule, HabitState, Interval } from '@/types/statistics';

export type HabitFilterTab = 'active' | 'paused' | 'archived';

export const HABIT_WEEKDAYS = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
] as const;

export const HABIT_STATE_LABELS: Record<HabitState, string> = {
  DONE: 'Realizado',
  PENDING: 'Hoje pendente',
  MISSED: 'Não realizado',
  OPTIONAL: 'Dia livre',
  OFF: 'Não programado',
  PAUSED: 'Em pausa',
  OUTSIDE: 'Fora da vigência',
};

export const EXECUTABLE_HABIT_STATES: ReadonlySet<HabitState> = new Set([
  'DONE',
  'PENDING',
  'MISSED',
  'OPTIONAL',
]);

export function latestSchedule(habit: Habit): HabitSchedule | undefined {
  return habit.schedules[habit.schedules.length - 1];
}

export function isWeeklyHabit(habit: Habit): boolean {
  return latestSchedule(habit)?.weeklyTarget != null;
}

export function formatFrequencyChip(schedule?: HabitSchedule): string {
  if (!schedule) return 'Sem programação';
  if (schedule.weeklyTarget != null) {
    return `${schedule.weeklyTarget}× por semana`;
  }
  if (schedule.weekdays.length === 7) return 'Todos os dias';
  return schedule.weekdays.map(day => HABIT_WEEKDAYS[day - 1].slice(0, 3)).join(' · ');
}

export function formatStreakValue(count: number, weekly: boolean): string {
  if (weekly) return `${count} ${count === 1 ? 'semana' : 'semanas'}`;
  return `${count} ${count === 1 ? 'dia' : 'dias'}`;
}

export function findActivePause(habit: Habit, today: string): Interval | undefined {
  return habit.pauses.find(pause => pause.startDate <= today && pause.endDate >= today);
}

export function findUpcomingPause(habit: Habit, today: string): Interval | undefined {
  return habit.pauses.find(pause => pause.startDate > today);
}

export function habitStatus(habit: Habit, today: string): HabitFilterTab {
  if (habit.archivedOn !== null) return 'archived';
  if (findActivePause(habit, today)) return 'paused';
  return 'active';
}

export function filterHabitsByStatus(habits: Habit[], filter: HabitFilterTab, today: string): Habit[] {
  return habits.filter(habit => habitStatus(habit, today) === filter);
}

export function canToggleHabitDay(state: HabitState, date: string, today: string, archivedOn: string | null): boolean {
  if (date > today) return false;
  if (archivedOn !== null && date >= archivedOn) return false;
  return EXECUTABLE_HABIT_STATES.has(state);
}
