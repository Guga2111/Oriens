package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.health.domain.PersonalRecords.Best;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** What the workout routes answer. A null {@code thumbnailUrl} may also mean that a custom exercise was deleted. */
public final class WorkoutViews {
    private WorkoutViews() {}

    /** {@code version} goes to the If-Match of an edit or a removal. {@code next} is the workout to do now. */
    @Schema(name = "HealthRoutine")
    public record RoutineView(Long id, long version, String name, RoutineMode mode, boolean active, RoutineSchedule.Next next,
                              List<RoutineWorkoutView> workouts) {}

    /** {@code weekdays} are ISO days, 1 for Monday. {@code lastStartedAt} is of the last finished session made from it. */
    @Schema(name = "HealthRoutineWorkout")
    public record RoutineWorkoutView(Long id, String name, List<Integer> weekdays, Instant lastStartedAt, List<RoutineExerciseView> exercises) {}

    /** {@code progression}, {@code dropSet} and {@code superset} are null without them. Neighbours with the same {@code superset} are one. */
    @Schema(name = "HealthRoutineExercise")
    public record RoutineExerciseView(ExerciseSummary exercise, int sets, int repsMin, int repsMax, ProgressionView progression, DropPlanView dropSet, Integer superset,
                                      NoteView note, LastSession last) {}

    /** When the load goes up, and by how much. With {@code minRir} 0, the RIR never holds it. */
    @Schema(name = "HealthProgression")
    public record ProgressionView(Progression.Rule rule, BigDecimal stepKg, int minRir) {
        static ProgressionView of(Progression progression) {
            return progression == null ? null : new ProgressionView(progression.rule(), progression.stepKg(), progression.minRir());
        }
    }

    /** Which sets are drop sets, each with this many reductions. */
    @Schema(name = "HealthDropPlan")
    public record DropPlanView(DropPlan.Target sets, int drops) {
        static DropPlanView of(DropPlan plan) { return plan == null ? null : new DropPlanView(plan.sets(), plan.drops()); }
    }

    /** The last finished session of an exercise, with every set that was done. */
    @Schema(name = "HealthExerciseLastSession")
    public record LastSession(Long sessionId, Instant startedAt, List<LastSet> sets) {}

    /** {@code drops} are the reductions of a drop set, and empty in any other. */
    @Schema(name = "HealthExerciseLastSet")
    public record LastSet(SetType type, BigDecimal weightKg, Integer reps, Integer rir, List<SetDrop> drops) {}

    /** A routine to start from: the content of a new one, not saved yet. */
    @Schema(name = "HealthRoutineTemplate")
    public record TemplateView(String key, String name, RoutineMode mode, List<TemplateWorkout> workouts) {}

    @Schema(name = "HealthRoutineTemplateWorkout")
    public record TemplateWorkout(String name, List<Integer> weekdays, List<TemplateExercise> exercises) {}

    @Schema(name = "HealthRoutineTemplateExercise")
    public record TemplateExercise(ExerciseSummary exercise, int sets, int repsMin, int repsMax) {}

    /**
     * A session with all its sets. {@code version} covers the session and its exercises, and goes to the If-Match of a
     * change in them; each set has its own version.
     */
    @Schema(name = "HealthWorkoutSession")
    public record SessionView(Long id, long version, Long routineId, Long workoutId, String name, SessionStatus status,
                              Instant startedAt, Instant finishedAt, SessionTotals totals, List<SessionExerciseView> exercises) {}

    /** Warm-up sets count only in {@code doneSets} and {@code totalSets}. A drop set is one set, with the volume of all its stages. */
    @Schema(name = "HealthWorkoutTotals")
    public record SessionTotals(int doneSets, int totalSets, int effectiveSets, BigDecimal volumeKg) {
        static SessionTotals of(List<WorkoutSet> sets) {
            return new SessionTotals((int) sets.stream().filter(WorkoutSet::isDone).count(), sets.size(), sets.stream().mapToInt(WorkoutSet::effectiveSets).sum(),
                sets.stream().filter(WorkoutSet::countsAsEffective).map(WorkoutSet::volumeKg).reduce(BigDecimal.ZERO, BigDecimal::add));
        }
    }

    /**
     * {@code exercise} has the name and the muscles of when it entered the session. {@code last} and {@code bestBefore}
     * are from before the session; the latter is what a set has to beat. {@code superset} is the same number in the neighbours done in turns, and null outside one.
     * {@code suggestion} is null without a {@code progression}, and does not follow the sets of this session.
     */
    @Schema(name = "HealthSessionExercise")
    public record SessionExerciseView(Long id, ExerciseSummary exercise, Integer repsMin, Integer repsMax, ProgressionView progression, Integer superset,
                                      NoteView note, LastSession last, Best bestBefore, LoadSuggestion suggestion, List<SetView> sets) {}

    /**
     * {@code estimatedOneRepMaxKg} and {@code record} are null in a set that is not done, or is a warm-up. In a drop set they
     * are of the first stage, like the weight, the repetitions and the RIR; {@code drops} has the others.
     */
    @Schema(name = "HealthWorkoutSet")
    public record SetView(Long id, long version, SetType type, BigDecimal weightKg, Integer reps, Integer rir, List<SetDrop> drops, boolean done,
                          BigDecimal estimatedOneRepMaxKg, SetRecord record) {
        static SetView of(WorkoutSet set, PersonalRecords records) {
            return new SetView(set.getId(), set.getVersion(), set.getType(), set.getWeightKg(), set.getReps(), set.getRir(), set.getDrops(), set.isDone(),
                set.countsAsEffective() ? OneRepMax.of(set.getWeightKg(), set.getReps()) : null, records.of(set.getId()));
        }
    }

    /** {@code session} is null when no workout is under way. */
    @Schema(name = "HealthCurrentWorkoutSession")
    public record CurrentSessionView(SessionView session) {}

    /** {@code session} is null when it had no set done, so nothing was kept. */
    @Schema(name = "HealthWorkoutSessionEnd")
    public record SessionEnd(Outcome outcome, SessionView session) {
        public enum Outcome { SAVED, DISCARDED }
    }

    /** A finished session in the history. {@code records} are the sets that beat a record, in the order of the session. */
    @Schema(name = "HealthWorkoutSessionSummary")
    public record SessionSummary(Long id, long version, String name, Instant startedAt, Instant finishedAt, SessionTotals totals,
                                 List<RecordView> records) {}

    @Schema(name = "HealthWorkoutRecord")
    public record RecordView(String exerciseName, BigDecimal weightKg, int reps, BigDecimal estimatedOneRepMaxKg, SetRecord record) {}

    @Schema(name = "HealthRecovery")
    public record RecoveryView(Instant calculatedAt, List<MuscleRecovery> muscles) {}
}
