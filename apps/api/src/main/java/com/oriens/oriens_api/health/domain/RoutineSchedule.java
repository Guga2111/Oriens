package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/** Which workout of a routine comes next, always from the sessions that were finished and never from a stored pointer. */
public final class RoutineSchedule {
    private RoutineSchedule() {}

    /** A workout in the order of the routine, with its last finished session; both are null when it was never done. */
    public record Slot(Long workoutId, List<Integer> weekdays, Long lastSessionId, LocalDate lastDay) {}

    /** {@code day} is the date of the workout in a routine of fixed days, and null in a rotation. */
    @Schema(name = "HealthNextWorkout")
    public record Next(Long workoutId, LocalDate day) {}

    /** Null when no workout has a day, as a routine always has a workout. */
    public static Next next(RoutineMode mode, List<Slot> slots, LocalDate today) {
        return mode == RoutineMode.SEQUENTIAL ? afterTheLast(slots) : onTheNextDay(slots, today);
    }

    private static Next afterTheLast(List<Slot> slots) {
        int last = IntStream.range(0, slots.size()).filter(i -> slots.get(i).lastSessionId() != null).boxed()
            .max(Comparator.comparing(i -> slots.get(i).lastSessionId())).orElse(-1);
        return new Next(slots.get((last + 1) % slots.size()).workoutId(), null);
    }

    /** A week from today is the last chance: the only workout of the week may be the one done today. */
    private static Next onTheNextDay(List<Slot> slots, LocalDate today) {
        for (LocalDate day = today; !day.isAfter(today.plusWeeks(1)); day = day.plusDays(1))
            for (Slot slot : slots)
                if (slot.weekdays().contains(day.getDayOfWeek().getValue()) && !day.equals(slot.lastDay())) return new Next(slot.workoutId(), day);
        return null;
    }
}
