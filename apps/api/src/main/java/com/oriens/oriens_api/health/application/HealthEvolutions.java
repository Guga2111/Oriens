package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietViews.Intake;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.OverviewViews.*;
import com.oriens.oriens_api.health.application.WorkoutSetRepository.SessionSet;
import com.oriens.oriens_api.health.application.WorkoutViews.RecordView;
import com.oriens.oriens_api.health.application.WorkoutViews.SessionTotals;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.*;

import static com.oriens.oriens_api.configuration.ProductClockConfiguration.ZONE;
import static java.util.stream.Collectors.*;

/** The weight, the food and the workouts of a period on the same dates, in a fixed number of queries for any length. */
@Service
@RequiredArgsConstructor
public class HealthEvolutions {
    private final DailyRecords records;
    private final ExerciseHistory history;
    private final ExerciseLibrary library;
    private final Clock clock;

    /** Without an end, or with one still to come, the period ends today; without a start it has 90 days. */
    @Transactional(readOnly = true)
    public EvolutionView of(Long owner, LocalDate startDate, LocalDate endDate) {
        LocalDate today = WeightLogs.today(clock);
        HealthPeriod period = HealthPeriod.of(startDate, endDate != null && endDate.isAfter(today) ? today : endDate, today);
        DailyRecords.Records found = records.find(owner, period);
        List<SessionSet> finished = found.sets().values().stream().flatMap(List::stream).filter(set -> set.session().isFinished()).toList();
        List<SessionSet> effective = finished.stream().filter(set -> set.set().countsAsEffective()).toList();
        List<SessionPoint> sessions = sessions(finished);

        Set<ExerciseRef> trained = effective.stream().map(set -> set.exercise().getExercise()).collect(toSet());
        PersonalRecords bests = history.records(owner, trained);
        Map<ExerciseRef, ExerciseSummary> current = library.find(owner, trained);

        Map<LocalDate, BigDecimal> volumeOf = sessions.stream().collect(toMap(SessionPoint::date, SessionPoint::volumeKg, BigDecimal::add));
        return new EvolutionView(period.start(), period.end(), points(found, volumeOf), goals(found), found.average(today), weight(found, today),
            sessions, muscles(effective), exercises(effective, bests, current), recordPoints(effective, bests));
    }

    private static List<EvolutionPoint> points(DailyRecords.Records found, Map<LocalDate, BigDecimal> volumeOf) {
        Map<LocalDate, BigDecimal> weightOf = found.weights().stream().collect(toMap(WeightLog::getWeighedOn, WeightLog::getWeightKg));
        return found.days().map(day -> {
            DailyGoal goal = found.goals().on(day);
            return new EvolutionPoint(day, weightOf.get(day), found.trend().on(day).orElse(null), found.intake().getOrDefault(day, Intake.NONE),
                goal == null ? null : goal.getKcal(), found.waterMl().get(day), volumeOf.get(day));
        }).toList();
    }

    private static List<GoalView> goals(DailyRecords.Records found) {
        return found.days().map(found.goals()::on).filter(Objects::nonNull).distinct().map(GoalView::of).toList();
    }

    private static WeightEvolution weight(DailyRecords.Records found, LocalDate today) {
        BigDecimal change = found.trend().on(found.period().start())
            .map(before -> found.trend().on(found.period().end()).orElseThrow().subtract(before)).orElse(null);
        return new WeightEvolution(found.latestWeight(), WeeklyPace.of(found.trend().weeklyChange(today)), change);
    }

    private static List<SessionPoint> sessions(List<SessionSet> finished) {
        return finished.stream().collect(groupingBy(SessionSet::session, LinkedHashMap::new, toList())).entrySet().stream().map(entry -> {
            SessionTotals totals = SessionTotals.of(entry.getValue().stream().map(SessionSet::set).toList());
            return new SessionPoint(entry.getKey().getId(), dayOf(entry.getKey()), entry.getKey().getName(), totals.effectiveSets(), totals.volumeKg());
        }).toList();
    }

    private static List<MuscleVolume> muscles(List<SessionSet> effective) {
        return Arrays.stream(MuscleGroup.values()).map(muscle -> new MuscleVolume(muscle,
            effective.stream().filter(set -> set.exercise().getPrimaryMuscle() == muscle).mapToInt(set -> set.set().effectiveSets()).sum(),
            effective.stream().map(set -> MuscleRecovery.weightOn(muscle, set.exercise().getPrimaryMuscle(), set.exercise().getSecondaryMuscles())
                .multiply(new BigDecimal(set.set().effectiveSets())))
                .reduce(BigDecimal.ZERO, BigDecimal::add))).toList();
    }

    private static List<ExerciseProgress> exercises(List<SessionSet> effective, PersonalRecords bests, Map<ExerciseRef, ExerciseSummary> current) {
        return effective.stream().collect(groupingBy(set -> set.exercise().getExercise())).entrySet().stream().map(entry -> {
            List<ExercisePoint> own = entry.getValue().stream().collect(groupingBy(SessionSet::session, LinkedHashMap::new, toList())).entrySet().stream()
                .map(session -> point(session.getKey(), session.getValue())).toList();
            return new ExerciseProgress(SessionViews.summary(entry.getValue().getLast().exercise(), current.get(entry.getKey())),
                bests.before(ExerciseHistory.NOW, entry.getKey()), own);
        }).sorted(Comparator.<ExerciseProgress>comparingInt(exercise -> exercise.sessions().size()).reversed()
            .thenComparing(exercise -> exercise.exercise().name()).thenComparing(exercise -> exercise.exercise().id())).toList();
    }

    private static ExercisePoint point(WorkoutSession session, List<SessionSet> own) {
        List<WorkoutSet> sets = own.stream().map(SessionSet::set).toList();
        return new ExercisePoint(session.getId(), dayOf(session), sets.stream().map(WorkoutSet::getWeightKg).max(Comparator.naturalOrder()).orElseThrow(),
            sets.stream().map(set -> OneRepMax.of(set.getWeightKg(), set.getReps())).max(Comparator.naturalOrder()).orElseThrow(),
            SessionTotals.of(sets).volumeKg(), sets.stream().map(set -> new SetPoint(set.getWeightKg(), set.getReps(), set.getDrops())).toList());
    }

    private static List<RecordPoint> recordPoints(List<SessionSet> effective, PersonalRecords bests) {
        return effective.stream().flatMap(set -> SessionViews.beaten(set.exercise(), List.of(set.set()), bests)
            .map((RecordView record) -> new RecordPoint(dayOf(set.session()), set.session().getId(), set.exercise().getExercise().source(),
                set.exercise().getExercise().id(), record))).toList();
    }

    private static LocalDate dayOf(WorkoutSession session) { return session.getStartedAt().atZone(ZONE).toLocalDate(); }
}
