package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietViews.Intake;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.WorkoutViews.RecordView;
import com.oriens.oriens_api.health.application.WorkoutViews.RecoveryView;
import com.oriens.oriens_api.health.application.WorkoutViews.SessionTotals;
import com.oriens.oriens_api.health.domain.ExerciseSource;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import com.oriens.oriens_api.health.domain.Nutrition;
import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import com.oriens.oriens_api.health.domain.PersonalRecords.Best;
import com.oriens.oriens_api.health.domain.SessionStatus;
import com.oriens.oriens_api.health.domain.SetDrop;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** What the summary and evolution routes answer. A null value is one that nobody recorded, never a zero. */
public final class OverviewViews {
    private OverviewViews() {}

    /**
     * {@code days} has the last 7 days in order, and the last one is {@code date}, today. {@code average} leaves today out,
     * as it is not over. {@code latestWeight} and {@code nextWorkout} are null when there is none.
     */
    @Schema(name = "HealthSummary")
    public record SummaryView(LocalDate date, List<PulseDayView> days, IntakeAverage average, NextWorkoutView nextWorkout, RecoveryView recovery,
                              WeightView latestWeight, WeeklyPace weeklyPace) {}

    /** {@code trendKg} is null before the first weighing and {@code goal} before the first goals. */
    @Schema(name = "HealthPulseDay")
    public record PulseDayView(LocalDate date, Intake intake, Integer waterMl, BigDecimal trendKg, GoalView goal, List<DayWorkoutView> workouts,
                               DayProgress progress) {}

    /** A workout by the day in which it began. */
    @Schema(name = "HealthDayWorkout")
    public record DayWorkoutView(Long sessionId, String name, SessionStatus status, SessionTotals totals) {}

    /**
     * How much of the goals of the day was reached, each up to 100. {@code workoutPercent} is null on a day without a
     * workout, done or planned, and the rest does not count against the person. {@code proteinPercent} and
     * {@code waterPercent} are null without a record or a goal. {@code scorePercent} is the average of the workout, when
     * there is one, the protein and the water, where one without a record is worth zero; it is null without goals.
     */
    @Schema(name = "HealthDayProgress")
    public record DayProgress(Integer workoutPercent, Integer proteinPercent, Integer waterPercent, Integer scorePercent) {}

    /** The workout to do now in the active routine. {@code day} is null in a rotation, which has no dates. */
    @Schema(name = "HealthNextWorkoutSummary")
    public record NextWorkoutView(Long routineId, Long workoutId, String name, LocalDate day, int exercises, int sets) {}

    /**
     * The average of the days that are over and have a confirmed meal: {@code loggedDays} of {@code days}. Each nutrient
     * has the average of the days that tell it; {@code missing} names those that some day does not tell in full.
     * {@code nutrition} is null without a logged day.
     */
    @Schema(name = "HealthIntakeAverage")
    public record IntakeAverage(int days, int loggedDays, Nutrition nutrition, List<Nutrient> missing) {}

    /**
     * {@code points} has every day of the period, so all the series share the same dates. {@code goals} has the ones in
     * force in the period, the oldest first. {@code sessions}, {@code exercises} and {@code records} follow the finished
     * workouts, by the day in which each one began.
     */
    @Schema(name = "HealthEvolution")
    public record EvolutionView(LocalDate startDate, LocalDate endDate, List<EvolutionPoint> points, List<GoalView> goals, IntakeAverage average,
                                WeightEvolution weight, List<SessionPoint> sessions, List<MuscleVolume> muscles, List<ExerciseProgress> exercises,
                                List<RecordPoint> records) {}

    /** {@code weightKg} is of the weighing of the day, and {@code volumeKg} is null on a day without a finished workout. */
    @Schema(name = "HealthEvolutionPoint")
    public record EvolutionPoint(LocalDate date, BigDecimal weightKg, BigDecimal trendKg, Intake intake, Integer goalKcal, Integer waterMl,
                                 BigDecimal volumeKg) {}

    /**
     * {@code changeKg} is how much the trend moved from the first to the last day of the period, null when it had not
     * begun on the first one. {@code latest} and {@code weeklyPace} are about today.
     */
    @Schema(name = "HealthWeightEvolution")
    public record WeightEvolution(WeightView latest, WeeklyPace weeklyPace, BigDecimal changeKg) {}

    @Schema(name = "HealthSessionPoint")
    public record SessionPoint(Long sessionId, LocalDate date, String name, int effectiveSets, BigDecimal volumeKg) {}

    /** {@code equivalentSets} adds half a set for each one in which the muscle only helped, as the recovery does. */
    @Schema(name = "HealthMuscleVolume")
    public record MuscleVolume(MuscleGroup muscle, int primarySets, BigDecimal equivalentSets) {}

    /** The most trained first. {@code best} is of all time, and null when no set had weight. */
    @Schema(name = "HealthExerciseProgress")
    public record ExerciseProgress(ExerciseSummary exercise, Best best, List<ExercisePoint> sessions) {}

    /** The effective sets of an exercise in one workout, with its heaviest weight and highest estimated 1RM. */
    @Schema(name = "HealthExercisePoint")
    public record ExercisePoint(Long sessionId, LocalDate date, BigDecimal weightKg, BigDecimal estimatedOneRepMaxKg, BigDecimal volumeKg, List<SetPoint> sets) {}

    /** {@code drops} are the reductions of a drop set: they count for the volume, not for the weight or the 1RM. */
    @Schema(name = "HealthSetPoint")
    public record SetPoint(BigDecimal weightKg, int reps, List<SetDrop> drops) {}

    /** {@code source} and {@code id} are of the exercise, as in {@link ExerciseProgress}: its name in the record is the one it had that day. */
    @Schema(name = "HealthRecordPoint")
    public record RecordPoint(LocalDate date, Long sessionId, ExerciseSource source, Long id, RecordView record) {}
}
