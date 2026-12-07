package com.oriens.oriens_api.service;

import com.oriens.oriens_api.entity.dto.statistics.HabitViews.Pause;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class HabitServiceTest {
    private static LocalDate d(String value) {
        return LocalDate.parse(value);
    }

    private static Pause p(String start, String end) {
        return new Pause(d(start), d(end));
    }

    @Test
    void uncoveredArchiveGapsReturnsEmptyForInvertedRange() {
        assertThat(HabitService.uncoveredArchiveGaps(d("2026-11-13"), d("2026-11-12"), List.of(), Set.of()))
            .isEmpty();
    }

    @Test
    void uncoveredArchiveGapsReturnsWholeIntervalWhenNothingBlocksIt() {
        assertThat(HabitService.uncoveredArchiveGaps(d("2026-11-05"), d("2026-11-12"), List.of(), Set.of()))
            .containsExactly(p("2026-11-05", "2026-11-12"));
        assertThat(HabitService.uncoveredArchiveGaps(d("2026-11-12"), d("2026-11-12"), List.of(), Set.of()))
            .containsExactly(p("2026-11-12", "2026-11-12"));
    }

    @Test
    void uncoveredArchiveGapsSubtractsOverlappingBoundaryAndInteriorPausesWithoutOverlap() {
        List<Pause> existing = List.of(
            p("2026-11-02", "2026-11-05"), // starts before range, overlaps start
            p("2026-11-08", "2026-11-09"), // strictly inside range
            p("2026-11-12", "2026-11-15")  // overlaps end into future
        );
        assertThat(HabitService.uncoveredArchiveGaps(d("2026-11-04"), d("2026-11-12"), existing, Set.of()))
            .containsExactly(p("2026-11-06", "2026-11-07"), p("2026-11-10", "2026-11-11"));
    }

    @Test
    void uncoveredArchiveGapsReturnsEmptyWhenExistingPausesCoverWholeRange() {
        assertThat(HabitService.uncoveredArchiveGaps(
            d("2026-11-05"), d("2026-11-12"), List.of(p("2026-11-01", "2026-11-20")), Set.of()
        )).isEmpty();

        assertThat(HabitService.uncoveredArchiveGaps(
            d("2026-11-05"), d("2026-11-12"),
            List.of(p("2026-11-05", "2026-11-08"), p("2026-11-09", "2026-11-12")),
            Set.of()
        )).isEmpty();
    }

    @Test
    void uncoveredArchiveGapsExcludesExecutionsAndHandlesOverlappingPauseAndExecution() {
        List<Pause> existing = List.of(p("2026-11-06", "2026-11-08"));
        Set<LocalDate> executions = Set.of(d("2026-11-07"), d("2026-11-10"), d("2026-11-01"));
        assertThat(HabitService.uncoveredArchiveGaps(d("2026-11-05"), d("2026-11-12"), existing, executions))
            .containsExactly(
                p("2026-11-05", "2026-11-05"),
                p("2026-11-09", "2026-11-09"),
                p("2026-11-11", "2026-11-12")
            );
    }

    @Test
    void uncoveredArchiveGapsHandlesMultiYearGapInSingleInterval() {
        assertThat(HabitService.uncoveredArchiveGaps(d("2020-01-01"), d("2026-11-12"), List.of(), Set.of()))
            .containsExactly(p("2020-01-01", "2026-11-12"));
    }
}
