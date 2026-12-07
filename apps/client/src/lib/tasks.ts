import type { Task, TaskStatus } from "@/types/task";
import type { HabitOccurrence } from "@/types/statistics";
import { PRIORITY_ORDER } from "@/lib/labels";

export interface TaskPeriod {
  id: "morning" | "afternoon" | "night";
  title: string;
  start: string;
  end: string;
  range: string;
  emptyLabel: string;
}

/**
 * Fronteiras dos períodos fixadas pela SPEC/§11.1 e pelos testes de
 * caracterização: 11:59:59/12:00:00 e 17:59:59/18:00:00.
 */
export const TASK_PERIODS: readonly TaskPeriod[] = [
  {
    id: "morning",
    title: "Manhã",
    start: "00:00:00",
    end: "11:59:59",
    range: "00:00–11:59",
    emptyLabel: "Nada pela manhã.",
  },
  {
    id: "afternoon",
    title: "Tarde",
    start: "12:00:00",
    end: "17:59:59",
    range: "12:00–17:59",
    emptyLabel: "Nada à tarde.",
  },
  {
    id: "night",
    title: "Noite",
    start: "18:00:00",
    end: "23:59:59",
    range: "18:00–23:59",
    emptyLabel: "Nada à noite.",
  },
];

export function compareTaskPriority(a: Task, b: Task) {
  return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority) || a.id - b.id;
}
export function compareTaskTime(a: Task, b: Task) {
  return (a.startTime ?? '24:00:00').localeCompare(b.startTime ?? '24:00:00') || compareTaskPriority(a, b);
}

export function compareHabitTime(a: HabitOccurrence, b: HabitOccurrence) {
  return (a.startTime ?? '24:00:00').localeCompare(b.startTime ?? '24:00:00') || a.name.localeCompare(b.name, 'pt-BR') || a.habitId - b.habitId;
}

export function getTasksForPeriod(
  tasks: Task[],
  start: string,
  end: string
): Task[] {
  return tasks
    .filter((task) => task.startTime != null && task.startTime >= start && task.startTime <= end)
    .sort(compareTaskTime);
}

export function getHabitsForPeriod(
  habits: readonly HabitOccurrence[],
  start: string,
  end: string
): HabitOccurrence[] {
  return habits
    .filter((habit) => habit.startTime != null && habit.startTime >= start && habit.startTime <= end)
    .sort(compareHabitTime);
}

export function groupTasksByPeriod(
  tasks: Task[],
  habits: readonly HabitOccurrence[] = []
): Array<TaskPeriod & { tasks: Task[]; habits: HabitOccurrence[] }> {
  return TASK_PERIODS.map((period) => ({
    ...period,
    tasks: getTasksForPeriod(tasks, period.start, period.end),
    habits: getHabitsForPeriod(habits, period.start, period.end),
  }));
}

function sortByStartTime(tasks: Task[]): Task[] {
  return [...tasks].sort(compareTaskTime);
}

/**
 * Descrição do PageHeader de /tasks, calculada das mesmas listas `tasks[]` e
 * `habits[]` que alimentam as seções (fonte única, SPEC §11.1 + S1).
 * Ocorrências `OPTIONAL` não concluídas não entram no total previsto.
 */
export function describeDay(tasks: Task[], habits: readonly HabitOccurrence[] = []): string {
  const activeTasks = tasks.filter(task => task.status !== "CANCELLED");
  const expectedHabits = habits.filter(habit => habit.state !== "OPTIONAL");
  const total = activeTasks.length + expectedHabits.length;
  if (total === 0) return "Nenhuma tarefa";

  const concludedTasks = activeTasks.filter((task) => task.status === "CONCLUDED").length;
  const completedHabits = expectedHabits.filter((habit) => habit.state === "DONE").length;
  const concluded = concludedTasks + completedHabits;
  const onDoing = activeTasks.filter((task) => task.status === "ON_DOING").length;
  const suffix = expectedHabits.length > 0 ? "concluídos" : "concluídas";
  const parts = [`${concluded} de ${total} ${suffix}`];

  if (onDoing > 0) {
    parts.push(`${onDoing} em andamento`);
  }

  const next = sortByStartTime(
    activeTasks.filter((task) => task.status !== "CONCLUDED" && task.status !== "CANCELLED")
  )[0];

  if (next) {
    parts.push(next.startTime ? `próxima às ${next.startTime.slice(0, 5)} — ${next.title}` : `sem horário — ${next.title}`);
  } else if (concluded === total) {
    parts.push("Tudo concluído");
  }

  return parts.join(" · ");
}

/** Descrição da visão semanal (SPEC §11.2). */
export function describeWeek(tasks: Task[]): string {
  tasks = tasks.filter(task => task.status !== "CANCELLED");
  if (tasks.length === 0) return "Nenhuma tarefa nesta semana";

  const concluded = tasks.filter((task) => task.status === "CONCLUDED").length;
  return `${concluded} de ${tasks.length} concluídas nesta semana`;
}

/** Work still to be done: backlog, to do or in progress. */
export const isOpenStatus = (status: TaskStatus) => status === "BACKLOG" || status === "PENDING" || status === "ON_DOING";

/** Open with a deadline before the product's today (YYYY-MM-DD). */
export function isTaskOverdue(task: { dueDate: string | null; status: TaskStatus }, today: string): boolean {
  return !!task.dueDate && task.dueDate < today && isOpenStatus(task.status);
}
