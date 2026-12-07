package com.oriens.oriens_api.entity.dto.statistics;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class HabitViews {
    private HabitViews() {}
    /** Frequency is either fixed {@code weekdays} or {@code weeklyTarget} executions per week on any day, never both. */
    @io.swagger.v3.oas.annotations.media.Schema(name = "HabitInput")
    public record Input(@NotBlank @Size(max=100) String name, List<@Min(1) @Max(7) Integer> weekdays,
                        @Min(1) @Max(7) Integer weeklyTarget, @NotNull LocalDate startDate, LocalDate endDate,
                        LocalTime startTime) {}
    public record Update(@NotNull Long version, @NotBlank @Size(max=100) String name,
                         List<@Min(1) @Max(7) Integer> weekdays, @Min(1) @Max(7) Integer weeklyTarget,
                         LocalTime startTime) {}
    public record Execution(@NotNull Long version, boolean completed) {}
    public record PauseInput(@NotNull Long version, @NotNull LocalDate startDate, @NotNull LocalDate endDate) {}
    public record Version(@NotNull Long version) {}
    public record Schedule(LocalDate startDate, LocalDate endDate, List<Integer> weekdays, Integer weeklyTarget,
                           LocalTime startTime) {}
    public record Pause(LocalDate startDate, LocalDate endDate) {}
    public record Day(LocalDate date, String state) {}
    public record Habit(Long id, String name, LocalDate createdOn, LocalDate startDate, LocalDate endDate,
                        LocalDate archivedOn, long version, LocalTime startTime, List<Schedule> schedules,
                        List<Pause> pauses, List<Day> days, long completed, long expected,
                        long previousCompleted, long previousExpected,
                        int currentStreak, int longestStreak) {}
    @io.swagger.v3.oas.annotations.media.Schema(name = "HabitOccurrence")
    public record Occurrence(Long habitId, String name, LocalDate date, String state, LocalTime startTime,
                             Integer weeklyTarget, Integer weekDone, long version) {}
    @io.swagger.v3.oas.annotations.media.Schema(name = "HabitSummary")
    public record Summary(StatisticsViews.Period period, LocalDate coverageFrom, List<Habit> habits,
                          List<StatisticsViews.DayCount> days, List<StatisticsViews.DayCount> previousDays,
                          long completed, long expected, long previousCompleted, long previousExpected) {}
}
