package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietViews.Intake;
import com.oriens.oriens_api.health.application.OverviewViews.*;
import com.oriens.oriens_api.health.application.WorkoutSetRepository.SessionSet;
import com.oriens.oriens_api.health.application.WorkoutViews.RoutineExerciseView;
import com.oriens.oriens_api.health.application.WorkoutViews.RoutineView;
import com.oriens.oriens_api.health.application.WorkoutViews.SessionTotals;
import com.oriens.oriens_api.health.domain.DailyGoal;
import com.oriens.oriens_api.health.domain.SessionStatus;
import com.oriens.oriens_api.health.domain.WorkoutSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

/** Today and the days before it, from the same records as the diary, the workouts and the weighings. */
@Service
@RequiredArgsConstructor
public class HealthSummaries {
    private static final int DAYS = 7;
    private static final BigDecimal FULL = new BigDecimal(100);

    private final DailyRecords records;
    private final WorkoutRoutines routines;
    private final MuscleRecoveries recoveries;
    private final Clock clock;

    @Transactional(readOnly = true)
    public SummaryView now(Long owner) {
        LocalDate today = WeightLogs.today(clock);
        DailyRecords.Records found = records.find(owner, new HealthPeriod(today.minusDays(DAYS - 1), today));
        NextWorkoutView next = routines.active(owner).map(HealthSummaries::next).orElse(null);
        boolean plannedToday = next != null && today.equals(next.day());
        List<PulseDayView> days = found.days().map(day -> day(found, day, plannedToday && day.equals(today))).toList();
        return new SummaryView(today, days, found.average(today), next, recoveries.now(owner), found.latestWeight(), WeeklyPace.of(found.trend().weeklyChange(today)));
    }

    private static PulseDayView day(DailyRecords.Records found, LocalDate day, boolean planned) {
        Intake intake = found.intake().getOrDefault(day, Intake.NONE);
        Integer water = found.waterMl().get(day);
        DailyGoal goal = found.goals().on(day);
        List<DayWorkoutView> workouts = workouts(found.sets().getOrDefault(day, List.of()));
        return new PulseDayView(day, intake, water, found.trend().on(day).orElse(null), GoalView.of(goal), workouts, progress(intake, water, goal, workouts, planned));
    }

    private static List<DayWorkoutView> workouts(List<SessionSet> sets) {
        return sets.stream().collect(groupingBy(SessionSet::session, LinkedHashMap::new, mapping(SessionSet::set, toList()))).entrySet().stream()
            .map(entry -> {
                WorkoutSession session = entry.getKey();
                return new DayWorkoutView(session.getId(), session.getName(), session.getStatus(), SessionTotals.of(entry.getValue()));
            }).toList();
    }

    private static DayProgress progress(Intake intake, Integer waterMl, DailyGoal goal, List<DayWorkoutView> workouts, boolean planned) {
        Integer workout = workoutPercent(workouts, planned);
        if (goal == null) return new DayProgress(workout, null, null, null);
        BigDecimal proteinG = intake.nutrition() == null ? null : intake.nutrition().proteinG();
        Integer protein = proteinG == null ? null : percent(proteinG, goal.getProteinG());
        Integer water = waterMl == null ? null : percent(new BigDecimal(waterMl), goal.getWaterMl());
        List<Integer> parts = Stream.of(workout, protein == null ? Integer.valueOf(0) : protein, water == null ? Integer.valueOf(0) : water)
            .filter(Objects::nonNull).toList();
        int score = new BigDecimal(parts.stream().mapToInt(Integer::intValue).sum()).divide(new BigDecimal(parts.size()), 0, RoundingMode.HALF_UP).intValueExact();
        return new DayProgress(workout, protein, water, score);
    }

    /** The one under way tells how much is left; a finished one has only what was done. */
    private static Integer workoutPercent(List<DayWorkoutView> workouts, boolean planned) {
        return workouts.stream().filter(workout -> workout.status() == SessionStatus.IN_PROGRESS).findFirst()
            .map(workout -> percent(new BigDecimal(workout.totals().doneSets()), workout.totals().totalSets()))
            .orElse(workouts.isEmpty() ? planned ? Integer.valueOf(0) : null : Integer.valueOf(100));
    }

    private static Integer percent(BigDecimal value, int goal) {
        if (goal == 0) return 100;
        return value.multiply(FULL).divide(new BigDecimal(goal), 0, RoundingMode.HALF_UP).min(FULL).intValueExact();
    }

    private static NextWorkoutView next(RoutineView routine) {
        if (routine.next() == null) return null;
        return routine.workouts().stream().filter(workout -> workout.id().equals(routine.next().workoutId())).findFirst()
            .map(workout -> new NextWorkoutView(routine.id(), workout.id(), workout.name(), routine.next().day(), workout.exercises().size(),
                workout.exercises().stream().mapToInt(RoutineExerciseView::sets).sum())).orElse(null);
    }
}
