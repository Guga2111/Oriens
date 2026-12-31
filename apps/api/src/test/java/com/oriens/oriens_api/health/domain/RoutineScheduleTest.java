package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.RoutineSchedule.Next;
import com.oriens.oriens_api.health.domain.RoutineSchedule.Slot;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static com.oriens.oriens_api.health.domain.RoutineMode.*;
import static org.assertj.core.api.Assertions.assertThat;

class RoutineScheduleTest {
    /** A Friday. */
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    @Test
    void theRotationFollowsTheLastFinishedSessionAndGoesAround() {
        assertThat(rotation(null, null, null)).as("never done").isEqualTo(1);
        assertThat(rotation(10L, null, null)).isEqualTo(2);
        assertThat(rotation(10L, 11L, 12L)).isEqualTo(1);
        assertThat(rotation(13L, 11L, 12L)).as("the first one was repeated").isEqualTo(2);
    }

    @Test
    void theFixedDaysGiveTheNextDateWithAWorkout() {
        Slot upper = new Slot(1L, List.of(1, 4), null, null), lower = new Slot(2L, List.of(2, 5), null, null);
        assertThat(fixed(TODAY, upper, lower)).isEqualTo(new Next(2L, TODAY));
        assertThat(fixed(TODAY.plusDays(1), upper, lower)).as("Saturday is a rest day").isEqualTo(new Next(1L, LocalDate.of(2026, 12, 28)));
        Slot done = new Slot(2L, List.of(2, 5), 9L, TODAY);
        assertThat(fixed(TODAY, upper, done)).as("already done today").isEqualTo(new Next(1L, LocalDate.of(2026, 12, 28)));
        assertThat(fixed(TODAY, new Slot(3L, List.of(5), 9L, TODAY))).as("the only day of the week").isEqualTo(new Next(3L, TODAY.plusWeeks(1)));
    }

    private static long rotation(Long... lastSessions) {
        List<Slot> slots = java.util.stream.IntStream.range(0, lastSessions.length)
            .mapToObj(i -> new Slot(i + 1L, List.of(), lastSessions[i], lastSessions[i] == null ? null : TODAY)).toList();
        return RoutineSchedule.next(SEQUENTIAL, slots, TODAY).workoutId();
    }

    private static Next fixed(LocalDate today, Slot... slots) { return RoutineSchedule.next(FIXED_DAYS, List.of(slots), today); }
}
