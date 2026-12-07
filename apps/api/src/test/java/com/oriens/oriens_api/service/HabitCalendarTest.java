package com.oriens.oriens_api.service;

import com.oriens.oriens_api.entity.dto.statistics.HabitViews.Pause;
import com.oriens.oriens_api.entity.dto.statistics.HabitViews.Schedule;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/** Weeks used here: 2026-11-02 (Mon) … 2026-11-08 (Sun) and 2026-11-09 (Mon) … 2026-11-15 (Sun). */
class HabitCalendarTest {
    static final List<Integer> EVERY_DAY = List.of(1, 2, 3, 4, 5, 6, 7);
    static LocalDate d(String value) { return value == null ? null : LocalDate.parse(value); }
    static LocalTime t(String value) { return value == null ? null : LocalTime.parse(value); }
    static Schedule weekly(int target, String start, String end) { return weekly(target, start, end, null); }
    static Schedule weekly(int target, String start, String end, String startTime) { return new Schedule(d(start), d(end), EVERY_DAY, target, t(startTime)); }
    static Schedule fixed(List<Integer> weekdays, String start, String end) { return fixed(weekdays, start, end, null); }
    static Schedule fixed(List<Integer> weekdays, String start, String end, String startTime) { return new Schedule(d(start), d(end), weekdays, null, t(startTime)); }
    static Set<LocalDate> done(String... days) { return new HashSet<>(Arrays.stream(days).map(LocalDate::parse).toList()); }
    static HabitCalendar calendar(List<Schedule> schedules, Set<LocalDate> executions, String today) {
        return new HabitCalendar(d("2026-11-02"), null, schedules, List.of(), executions, d(today));
    }
    static List<String> week(HabitCalendar calendar, String monday) {
        return d(monday).datesUntil(d(monday).plusDays(7)).map(calendar::state).toList();
    }

    // Regression: a "5x per week" habit used to be bound to fixed weekdays, so training on any
    // other day counted as a missed occurrence and the real execution was not counted.
    @Test void weeklyTargetAcceptsAnyDaysAndNeverMissesAMetWeek() {
        var calendar = calendar(List.of(weekly(5, "2026-11-02", null)),
            done("2026-11-02", "2026-11-04", "2026-11-05", "2026-11-07", "2026-11-08",
                 "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-14", "2026-11-15"), "2026-11-16");
        assertThat(week(calendar, "2026-11-02")).containsExactly("DONE", "OPTIONAL", "DONE", "DONE", "OPTIONAL", "DONE", "DONE");
        assertThat(week(calendar, "2026-11-09")).containsExactly("OPTIONAL", "DONE", "DONE", "DONE", "OPTIONAL", "DONE", "DONE");
    }

    @Test void anOpenWeekIsNotMissedWhileTheTargetIsStillReachable() {
        var calendar = calendar(List.of(weekly(5, "2026-11-02", null)), done("2026-11-09", "2026-11-10"), "2026-11-12");
        assertThat(week(calendar, "2026-11-09").subList(0, 4)).containsExactly("DONE", "DONE", "OPTIONAL", "PENDING");
    }

    @Test void onlyTheShortfallIsMissedOnceTheWeekCanNoLongerReachTheTarget() {
        var closed = calendar(List.of(weekly(5, "2026-11-02", null)), done("2026-11-02", "2026-11-03"), "2026-11-12");
        assertThat(week(closed, "2026-11-02")).containsExactly("DONE", "DONE", "OPTIONAL", "OPTIONAL", "MISSED", "MISSED", "MISSED");

        var late = calendar(List.of(weekly(5, "2026-11-02", null)), done("2026-11-09"), "2026-11-14");
        assertThat(week(late, "2026-11-09").subList(0, 6)).containsExactly("DONE", "OPTIONAL", "OPTIONAL", "MISSED", "MISSED", "PENDING");
    }

    @Test void executionsBeyondTheTargetAreDoneAndLeaveNothingPending() {
        var calendar = calendar(List.of(weekly(2, "2026-11-02", null)), done("2026-11-09", "2026-11-10", "2026-11-11"), "2026-11-12");
        assertThat(week(calendar, "2026-11-09").subList(0, 4)).containsExactly("DONE", "DONE", "DONE", "OPTIONAL");
    }

    @Test void aShortenedWeekProratesTheTargetRoundingUp() {
        // Starts on Wednesday: 5 of 7 days in force, so 5 × 5/7 → 4 expected.
        var started = new HabitCalendar(d("2026-11-04"), null, List.of(weekly(5, "2026-11-04", null)), List.of(), Set.of(), d("2026-11-12"));
        assertThat(week(started, "2026-11-02")).containsExactly("OUTSIDE", "OUTSIDE", "OPTIONAL", "MISSED", "MISSED", "MISSED", "MISSED");
        // A two-day pause on a daily target leaves 5 required days.
        var paused = new HabitCalendar(d("2026-11-02"), null, List.of(weekly(7, "2026-11-02", null)),
            List.of(new Pause(d("2026-11-02"), d("2026-11-03"))), Set.of(), d("2026-11-12"));
        assertThat(week(paused, "2026-11-02")).containsExactly("PAUSED", "PAUSED", "MISSED", "MISSED", "MISSED", "MISSED", "MISSED");
    }

    @Test void fixedWeekdaysKeepTheirOriginalBehaviour() {
        var calendar = calendar(List.of(fixed(List.of(1, 5), "2026-11-02", null)), done("2026-11-02"), "2026-11-13");
        assertThat(week(calendar, "2026-11-02")).containsExactly("DONE", "OFF", "OFF", "OFF", "MISSED", "OFF", "OFF");
        assertThat(calendar.state(d("2026-11-13"))).isEqualTo("PENDING");
    }

    @Test void aMidWeekSwitchJudgesEachPartByItsOwnSchedule() {
        // Fixed Mon–Wed until Wednesday, then 3x/week: Thu–Sun is 4/7 of a week, so 2 are expected.
        var calendar = calendar(List.of(fixed(List.of(1, 2, 3), "2026-11-02", "2026-11-11"), weekly(3, "2026-11-12", null)),
            done("2026-11-09", "2026-11-12"), "2026-11-15");
        assertThat(week(calendar, "2026-11-09")).containsExactly("DONE", "MISSED", "MISSED", "DONE", "OPTIONAL", "OPTIONAL", "PENDING");
    }

    @Test void fixedOccurrenceProjectsUpcomingInFutureAndOmitsOffPausedAndOutside() {
        // Fixed Mon (1), Wed (3), Fri (5), paused on Fri 2026-11-13, ended on Tue 2026-11-17.
        var calendar = new HabitCalendar(
            d("2026-11-09"),
            d("2026-11-17"),
            List.of(fixed(List.of(1, 3, 5), "2026-11-09", null)),
            List.of(new Pause(d("2026-11-13"), d("2026-11-13"))),
            done("2026-11-09"),
            d("2026-11-11")
        );
        // Before start -> OUTSIDE (omitted)
        assertThat(calendar.occurrence(d("2026-11-08"))).isEmpty();
        // Past done -> DONE
        assertThat(calendar.occurrence(d("2026-11-09"))).contains(new HabitCalendar.DayOccurrence("DONE", null, null, null));
        // Unscheduled weekday -> OFF (omitted)
        assertThat(calendar.occurrence(d("2026-11-10"))).isEmpty();
        // Today -> PENDING
        assertThat(calendar.occurrence(d("2026-11-11"))).contains(new HabitCalendar.DayOccurrence("PENDING", null, null, null));
        // Paused future day -> PAUSED (omitted)
        assertThat(calendar.occurrence(d("2026-11-13"))).isEmpty();
        // Future scheduled day -> UPCOMING
        assertThat(calendar.occurrence(d("2026-11-16"))).contains(new HabitCalendar.DayOccurrence("UPCOMING", null, null, null));
        // After end / archived -> OUTSIDE (omitted)
        assertThat(calendar.occurrence(d("2026-11-18"))).isEmpty();
    }

    @Test void weeklyOccurrenceOmitsFutureDaysAndReportsQuotaAndOptional() {
        // 3x/week starting Mon 2026-11-09; today is Wed 2026-11-11 with 1 execution on Mon.
        var calendar = calendar(List.of(weekly(3, "2026-11-09", null)), done("2026-11-09"), "2026-11-11");
        assertThat(calendar.occurrence(d("2026-11-09"))).contains(new HabitCalendar.DayOccurrence("DONE", null, 3, 1));
        assertThat(calendar.occurrence(d("2026-11-10"))).contains(new HabitCalendar.DayOccurrence("OPTIONAL", null, 3, 1));
        assertThat(calendar.occurrence(d("2026-11-11"))).contains(new HabitCalendar.DayOccurrence("PENDING", null, 3, 1));
        // Future days are omitted for weekly-target habits.
        assertThat(calendar.occurrence(d("2026-11-12"))).isEmpty();
        assertThat(calendar.occurrence(d("2026-11-15"))).isEmpty();
    }

    @Test void weeklyOccurrenceInShortenedWeekUsesProratedQuota() {
        // Starts Wed 2026-11-04 (5 days in force -> prorated quota = 4), today is Fri 2026-11-06, 1 done.
        var calendar = new HabitCalendar(
            d("2026-11-04"),
            null,
            List.of(weekly(5, "2026-11-04", null)),
            List.of(),
            done("2026-11-04"),
            d("2026-11-06")
        );
        assertThat(calendar.occurrence(d("2026-11-03"))).isEmpty();
        assertThat(calendar.occurrence(d("2026-11-04"))).contains(new HabitCalendar.DayOccurrence("DONE", null, 4, 1));
        assertThat(calendar.occurrence(d("2026-11-05"))).contains(new HabitCalendar.DayOccurrence("OPTIONAL", null, 4, 1));
        assertThat(calendar.occurrence(d("2026-11-06"))).contains(new HabitCalendar.DayOccurrence("PENDING", null, 4, 1));
    }

    @Test void occurrenceUsesStartTimeFromTheScheduleRevisionInForceOnThatDay() {
        var calendar = calendar(
            List.of(
                fixed(EVERY_DAY, "2026-11-02", "2026-11-11", "07:00:00"),
                fixed(EVERY_DAY, "2026-11-12", null, "19:30:00")
            ),
            done("2026-11-10"),
            "2026-11-11"
        );
        assertThat(calendar.occurrence(d("2026-11-10"))).contains(new HabitCalendar.DayOccurrence("DONE", t("07:00:00"), null, null));
        assertThat(calendar.occurrence(d("2026-11-11"))).contains(new HabitCalendar.DayOccurrence("PENDING", t("07:00:00"), null, null));
        assertThat(calendar.occurrence(d("2026-11-12"))).contains(new HabitCalendar.DayOccurrence("UPCOMING", t("19:30:00"), null, null));
    }

    @Test void fixedStreakIgnoresOffPausedAndTodayPendingAndTracksLongestAcrossMisses() {
        // Mon (1), Wed (3), Fri (5).
        // Week 1 (2026-11-02): Mon DONE, Wed DONE, Fri DONE -> run 3, longest 3
        // Week 2 (2026-11-09): Mon MISSED -> run 0; Wed PAUSED -> run 0; Fri DONE -> run 1
        // Week 3 (2026-11-16): Mon DONE -> run 2; Wed PENDING (today) -> run stays 2
        var calendar = new HabitCalendar(
            d("2026-11-02"),
            null,
            List.of(fixed(List.of(1, 3, 5), "2026-11-02", null)),
            List.of(new Pause(d("2026-11-11"), d("2026-11-11"))),
            done("2026-11-02", "2026-11-04", "2026-11-06", "2026-11-13", "2026-11-16"),
            d("2026-11-18")
        );
        assertThat(calendar.streak()).isEqualTo(new HabitCalendar.Streak(2, 3));

        // Marking today (2026-11-18) DONE increments currentStreak to 3
        var afterToday = new HabitCalendar(
            d("2026-11-02"),
            null,
            List.of(fixed(List.of(1, 3, 5), "2026-11-02", null)),
            List.of(new Pause(d("2026-11-11"), d("2026-11-11"))),
            done("2026-11-02", "2026-11-04", "2026-11-06", "2026-11-13", "2026-11-16", "2026-11-18"),
            d("2026-11-18")
        );
        assertThat(afterToday.streak()).isEqualTo(new HabitCalendar.Streak(3, 3));
    }

    @Test void weeklyStreakCountsConsecutiveMetWeeksHandlesOpenShortenedAndPausedWeeks() {
        // 3x/week starting Wed 2026-10-28 (5 days in force -> prorated target = 3).
        // W0 (Oct 28–Nov 1): 3/3 DONE -> run 1
        // W1 (Nov 2–8): 3/3 DONE -> run 2
        // W2 (Nov 9–15): fully paused -> skipped, run stays 2
        // W3 (Nov 16–22): 1/3 -> missed, run resets to 0 (longest 2)
        // W4 (Nov 23–29): 3/3 DONE -> run 1
        // W5 (Nov 30–Dec 6, current week, today is Wed Dec 2): 1/3 DONE -> reachable, run stays 1
        var openCurrent = new HabitCalendar(
            d("2026-10-28"),
            null,
            List.of(weekly(3, "2026-10-28", null)),
            List.of(new Pause(d("2026-11-09"), d("2026-11-15"))),
            done(
                "2026-10-28", "2026-10-30", "2026-11-01",
                "2026-11-02", "2026-11-04", "2026-11-06",
                "2026-11-16",
                "2026-11-23", "2026-11-25", "2026-11-27",
                "2026-11-30"
            ),
            d("2026-12-02")
        );
        assertThat(openCurrent.streak()).isEqualTo(new HabitCalendar.Streak(1, 2));

        // Completing the current week's quota increments currentStreak to 2
        var metCurrent = new HabitCalendar(
            d("2026-10-28"),
            null,
            List.of(weekly(3, "2026-10-28", null)),
            List.of(new Pause(d("2026-11-09"), d("2026-11-15"))),
            done(
                "2026-10-28", "2026-10-30", "2026-11-01",
                "2026-11-02", "2026-11-04", "2026-11-06",
                "2026-11-16",
                "2026-11-23", "2026-11-25", "2026-11-27",
                "2026-11-30", "2026-12-01", "2026-12-02"
            ),
            d("2026-12-02")
        );
        assertThat(metCurrent.streak()).isEqualTo(new HabitCalendar.Streak(2, 2));

        // When current week is Sunday Dec 6 with only 1/3 done (impossible to reach 3), streak breaks to 0
        var impossibleCurrent = new HabitCalendar(
            d("2026-10-28"),
            null,
            List.of(weekly(3, "2026-10-28", null)),
            List.of(new Pause(d("2026-11-09"), d("2026-11-15"))),
            done(
                "2026-10-28", "2026-10-30", "2026-11-01",
                "2026-11-02", "2026-11-04", "2026-11-06",
                "2026-11-16",
                "2026-11-23", "2026-11-25", "2026-11-27",
                "2026-11-30"
            ),
            d("2026-12-06")
        );
        assertThat(impossibleCurrent.streak()).isEqualTo(new HabitCalendar.Streak(0, 2));
    }

    @Test void streakHandlesLongHistoryAndFutureStartEfficiently() {
        var futureHabit = new HabitCalendar(
            d("2026-12-01"), null, List.of(fixed(EVERY_DAY, "2026-12-01", null)), List.of(), Set.of(), d("2026-11-15")
        );
        assertThat(futureHabit.streak()).isEqualTo(new HabitCalendar.Streak(0, 0));

        // 5 years daily history (~1826 days): first 1000 done, 1 missed, remaining done
        LocalDate start = d("2021-11-15");
        LocalDate today = d("2026-11-15");
        Set<LocalDate> execs = new HashSet<>();
        int index = 0;
        for (LocalDate day = start; !day.isAfter(today); day = day.plusDays(1)) {
            if (index != 1000) execs.add(day);
            index++;
        }
        var longHabit = new HabitCalendar(start, null, List.of(fixed(EVERY_DAY, "2021-11-15", null)), List.of(), execs, today);
        HabitCalendar.Streak streak = longHabit.streak();
        assertThat(streak.longest()).isEqualTo(1000);
        assertThat(streak.current()).isEqualTo(index - 1001);
    }
}
