import { useState } from "react";
import {
  PULSE_7D,
  ROUTINES,
  SLOT_EXERCISE_IDS,
  WEEK_DAYS,
  type PlannedExercise,
  type Routine,
  type SessionRecord,
} from "./healthFixtures";
import { SLICE2_PLAN } from "./slice2";

export type RoutineSlot = Routine["slots"][number];
export type SlotPlan = PlannedExercise[];
export type SlotStatus = "active" | "done" | "next" | null;

const today = PULSE_7D.find((day) => day.today)!.dow;

/** Próxima sessão: na rotação, a seguinte à feita hoje; em dias fixos, a do próximo dia marcado */
function nextSlot(routine: Routine, doneToday: string[]) {
  const { slots } = routine;
  if (routine.mode === "FIXED_DAYS") {
    const start = WEEK_DAYS.indexOf(today);
    for (let offset = 0; offset < WEEK_DAYS.length; offset++) {
      const day = WEEK_DAYS[(start + offset) % WEEK_DAYS.length];
      const scheduled = slots.find((slot) => slot.days?.includes(day) && !(offset === 0 && doneToday.includes(slot.title)));
      if (scheduled) return scheduled;
    }
  }
  const last = slots.findIndex((slot) => slot.title === doneToday[0]);
  if (last >= 0) return slots[(last + 1) % slots.length];
  return slots.find((slot) => slot.next) ?? slots[0];
}

/** Fichas e a sessão escolhida; vive no App para sobreviver à troca de tela */
export function useRoutines(sessionsToday: SessionRecord[], activeSession: string | null) {
  const [routines, setRoutines] = useState<Routine[]>(ROUTINES);
  const [plans, setPlans] = useState<Record<string, SlotPlan>>(SLOT_EXERCISE_IDS);
  const [routineId, setRoutineId] = useState(ROUTINES[0].id);
  const [slotId, setSlotId] = useState<string | null>(null);

  const doneToday = sessionsToday.map((s) => s.name);
  const routine = routines.find((r) => r.id === routineId) ?? routines[0];
  const next = nextSlot(routine, doneToday);
  const inProgress = routine.slots.find((s) => s.title === activeSession);
  const slot = routine.slots.find((s) => s.id === slotId) ?? inProgress ?? next;

  const statusOf = (s: RoutineSlot): SlotStatus =>
    s.title === activeSession ? "active" : doneToday.includes(s.title) ? "done" : s.id === next.id ? "next" : null;

  const activate = (id: string) => {
    setRoutineId(id);
    setSlotId(null);
  };

  const save = (saved: Routine, savedPlans: Record<string, SlotPlan>) => {
    setRoutines((prev) => (prev.some((r) => r.id === saved.id) ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev]));
    setPlans((prev) => ({ ...prev, ...savedPlans }));
    activate(saved.id);
  };

  /** Prévia da Fatia 2: o Pull B ganha progressão, superset e drop set; desligar volta à ficha de sempre */
  const loadSample = (slice2: boolean) => {
    setRoutines(ROUTINES.map((r) => ({ ...r, slots: r.slots.map((s) => (slice2 && s.id === "pull-b" ? { ...s, exercises: SLICE2_PLAN.length } : s)) })));
    setPlans(slice2 ? { ...SLOT_EXERCISE_IDS, "pull-b": SLICE2_PLAN } : SLOT_EXERCISE_IDS);
    activate(ROUTINES[0].id);
  };

  return {
    loadSample,
    routine,
    others: routines.filter((r) => r.id !== routine.id),
    slot,
    plans,
    trainedToday: doneToday.length > 0,
    statusOf,
    selectSlot: setSlotId,
    activate,
    save,
  };
}

export type Routines = ReturnType<typeof useRoutines>;
