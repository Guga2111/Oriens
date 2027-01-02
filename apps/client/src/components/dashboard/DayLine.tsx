import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { productNow } from "@/lib/product-time";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TASK_STATUS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { HabitOccurrence, HabitOccurrenceState } from "@/types/statistics";
import type { Task } from "@/types/task";

const DAY_START_MINUTES = 6 * 60;
const DAY_END_MINUTES = 24 * 60;

const HABIT_MARKER_STATE: Record<HabitOccurrenceState, string> = {
  DONE: "concluído",
  PENDING: "pendente",
  MISSED: "falta",
  UPCOMING: "previsto",
  OPTIONAL: "livre",
};

interface DayLineEntry {
  key: string;
  rowId: string;
  kind: "task" | "habit";
  startTime: string;
  label: string;
  tone: "done" | "doing" | "default";
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function positionFor(time: string): number {
  const minutes = timeToMinutes(time);
  if (minutes <= DAY_START_MINUTES) return 0;
  if (minutes >= DAY_END_MINUTES) return 100;
  return ((minutes - DAY_START_MINUTES) / (DAY_END_MINUTES - DAY_START_MINUTES)) * 100;
}

function buildDayLineGroups(tasks: Task[], habits: readonly HabitOccurrence[]): Array<[string, DayLineEntry[]]> {
  const entries: DayLineEntry[] = [];

  for (const task of tasks) {
    if (!task.startTime || task.status === "CANCELLED") continue;
    entries.push({
      key: `task-${task.id}`,
      rowId: `task-row-${task.id}`,
      kind: "task",
      startTime: task.startTime,
      label: `${task.startTime.slice(0, 5)}, ${task.title}, ${TASK_STATUS[task.status].label.toLowerCase()}`,
      tone: task.status === "CONCLUDED" ? "done" : task.status === "ON_DOING" ? "doing" : "default",
    });
  }

  for (const habit of habits) {
    if (!habit.startTime || habit.state === "OPTIONAL") continue;
    entries.push({
      key: `habit-${habit.habitId}-${habit.date}`,
      rowId: `habit-row-${habit.habitId}-${habit.date}`,
      kind: "habit",
      startTime: habit.startTime,
      label: `${habit.startTime.slice(0, 5)}, hábito ${habit.name}, ${HABIT_MARKER_STATE[habit.state]}`,
      tone: habit.state === "DONE" ? "done" : "default",
    });
  }

  const groups: Record<string, DayLineEntry[]> = {};
  for (const entry of entries) {
    // The clamped pre-06 range is one position too, so its targets must share a menu.
    const key = timeToMinutes(entry.startTime) <= DAY_START_MINUTES ? "06:00" : entry.startTime.slice(0, 5);
    (groups[key] ??= []).push(entry);
  }
  return Object.entries(groups);
}

function groupAriaLabel(minute: string, group: DayLineEntry[]): string {
  if (group.length === 1) return group[0].label;
  const hasTasks = group.some(entry => entry.kind === "task");
  const hasHabits = group.some(entry => entry.kind === "habit");
  const noun = hasTasks && hasHabits ? "itens" : hasHabits ? "hábitos" : "tarefas";
  return `${minute}, ${group.length} ${noun}`;
}

interface DayLineProps {
  tasks: Task[];
  habits?: readonly HabitOccurrence[];
  date: Date;
}

/**
 * Faixa de 06h a 24h com uma marca por tarefa ou hábito com horário (SPEC §11.1).
 * Cada marca é um `<button>` que rola até a linha correspondente e a foca. A linha
 * "agora" só aparece quando a data é a de hoje. Abaixo de 640 px vira uma faixa
 * compacta de 40 px, só com marcas e a linha "agora" (SPEC §11.1).
 */
export function DayLine({ tasks, habits = [], date }: DayLineProps) {
  const selectedRowId = useRef<string | null>(null);
  const [now, setNow] = useState(() => productNow());
  const isToday = format(date, "yyyy-MM-dd") === now.date;

  useEffect(() => {
    const interval = window.setInterval(() => setNow(productNow()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const nowMinutes = timeToMinutes(now.time);
  const nowPosition =
    isToday && nowMinutes >= DAY_START_MINUTES && nowMinutes <= DAY_END_MINUTES
      ? ((nowMinutes - DAY_START_MINUTES) /
          (DAY_END_MINUTES - DAY_START_MINUTES)) *
        100
      : null;

  const focusRow = (rowId: string) => {
    const row = document.getElementById(rowId);
    if (!row) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView?.({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    row.focus({ preventScroll: true });
  };

  const groups = buildDayLineGroups(tasks, habits);

  return (
    <div
      role="list"
      aria-label="Linha do dia"
      className="relative mt-6 h-11 overflow-hidden rounded-lg border bg-card sm:h-16"
    >
      <div aria-hidden className="absolute inset-0 grid grid-cols-3">
        <div className="bg-muted/40" />
        <div className="bg-muted/20" />
        <div className="bg-muted/40" />
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1 hidden grid-cols-3 text-center text-xs text-muted-foreground sm:grid"
      >
        <span>Manhã</span>
        <span>Tarde</span>
        <span>Noite</span>
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-1 hidden justify-between px-2 text-xs tabular-nums text-muted-foreground sm:flex"
      >
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>

      {groups.map(([minute, group]) => {
        const position = positionFor(minute);
        const first = group[0];
        const marker = (
          // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: timeline marker positioned by runtime left/transform; Button padding, gap and active scale would displace it
          <button
            type="button"
            className="absolute top-1/2 z-10 flex h-11 min-w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{
              left: `${position}%`,
              transform: position === 0 ? "translate(0, -50%)" : position === 100 ? "translate(-100%, -50%)" : "translate(-50%, -50%)",
            }}
            aria-label={groupAriaLabel(minute, group)}
            title={group.map(entry => entry.label).join(" · ")}
            onClick={group.length === 1 ? () => focusRow(first.rowId) : undefined}
          >
            <span
              aria-hidden
              className={cn(
                "h-4 w-1 rounded-full",
                first.tone === "done" ? "bg-muted-foreground" : first.tone === "doing" ? "bg-primary" : "bg-foreground/40",
              )}
            />
            {group.length > 1 && <span className="ml-1 text-xs tabular-nums">{group.length}</span>}
          </button>
        );
        return group.length === 1 ? (
          <span key={minute} role="listitem">{marker}</span>
        ) : (
          <span key={minute} role="listitem">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>{marker}</DropdownMenuTrigger>
              <DropdownMenuContent
                className="max-sm:[&_[role=menuitem]]:min-h-11"
                onCloseAutoFocus={e => {
                  if (selectedRowId.current !== null) {
                    e.preventDefault();
                    focusRow(selectedRowId.current);
                    selectedRowId.current = null;
                  }
                }}
              >
                {group.map(entry => (
                  <DropdownMenuItem key={entry.key} onSelect={() => { selectedRowId.current = entry.rowId; }}>
                    {entry.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        );
      })}

      {nowPosition !== null && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-now"
            style={{ left: `${nowPosition}%` }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-0 z-20 hidden -translate-x-1/2 rounded bg-card px-1 text-xs font-medium text-foreground sm:block"
            style={{ left: `${Math.min(94, Math.max(6, nowPosition))}%` }}
          >
            agora
          </span>
        </>
      )}
    </div>
  );
}
