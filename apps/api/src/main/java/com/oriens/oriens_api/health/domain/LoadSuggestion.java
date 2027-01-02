package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.IntStream;

/**
 * What to do now in an exercise with a progression, from the last time it was done (spec, "Regras de contagem"). It is
 * only a suggestion: nothing writes it into a set. {@code sets} has one for each planned set, and is empty without history.
 */
@Schema(name = "HealthLoadSuggestion")
public record LoadSuggestion(Outcome outcome, List<Target> sets, Reason reason) {
    private static final BigDecimal HEAVIEST_KG = new BigDecimal(999);

    @Schema(name = "HealthSuggestionOutcome")
    public enum Outcome { PROGRESS, HOLD, NO_HISTORY }

    @Schema(name = "HealthSuggestedSet")
    public record Target(BigDecimal weightKg, int reps) {}

    /**
     * Why, for the screen to say it. {@code doneSets} of {@code plannedSets} were done the last time, each asked for
     * {@code targetReps}. {@code setNumbers} are the ones that held the load back, from 1 among the effective sets.
     */
    @Schema(name = "HealthSuggestionReason")
    public record Reason(Code code, int plannedSets, int doneSets, int targetReps, int minRir, List<Integer> setNumbers) {
        /** NO_LOAD is the top of the range without any weight to raise. */
        @Schema(name = "HealthSuggestionReasonCode")
        public enum Code { NO_HISTORY, MISSING_SETS, BELOW_TARGET, LOW_RIR, TARGET_REACHED, NO_LOAD }
    }

    /** A set of the last time; of a drop set, its first stage. */
    public record Done(SetType type, BigDecimal weightKg, int reps, Integer rir) {
        private boolean hasLoad() { return weightKg.signum() > 0; }

        /** A set to failure had nothing in reserve, whatever was written. Without a RIR, only the repetitions decide. */
        private boolean isUnder(int minRir) {
            Integer reserve = type == SetType.FAILURE ? Integer.valueOf(0) : rir;
            return reserve != null && reserve < minRir;
        }
    }

    public static LoadSuggestion of(Progression progression, int plannedSets, int repsMin, int repsMax, List<Done> last) {
        List<Done> done = last.stream().filter(set -> set.type().isEffective()).limit(plannedSets).toList();
        boolean loaded = done.stream().anyMatch(Done::hasLoad);
        // Without weight only the repetitions can go up, so the target is always the top.
        int target = progression.rule() == Progression.Rule.LINEAR && loaded ? repsMin : repsMax;
        Reason reason = reason(progression, plannedSets, target, done, loaded);
        if (done.isEmpty()) return new LoadSuggestion(Outcome.NO_HISTORY, List.of(), reason);

        boolean up = reason.code() == Reason.Code.TARGET_REACHED;
        List<Target> sets = IntStream.range(0, plannedSets).mapToObj(i -> done.get(Math.min(i, done.size() - 1)))
            .map(set -> next(progression, repsMin, repsMax, set, up)).toList();
        return new LoadSuggestion(up ? Outcome.PROGRESS : Outcome.HOLD, sets, reason);
    }

    private static Reason reason(Progression progression, int plannedSets, int target, List<Done> done, boolean loaded) {
        List<Integer> below = IntStream.range(0, done.size()).filter(i -> done.get(i).reps() < target).mapToObj(i -> i + 1).toList();
        List<Integer> tired = IntStream.range(0, done.size()).filter(i -> done.get(i).isUnder(progression.minRir())).mapToObj(i -> i + 1).toList();
        Reason.Code code;
        List<Integer> numbers = List.of();
        if (done.isEmpty()) code = Reason.Code.NO_HISTORY;
        else if (done.size() < plannedSets) code = Reason.Code.MISSING_SETS;
        else if (!below.isEmpty()) {
            code = Reason.Code.BELOW_TARGET;
            numbers = below;
        } else if (!loaded) code = Reason.Code.NO_LOAD;
        else if (!tired.isEmpty()) {
            code = Reason.Code.LOW_RIR;
            numbers = tired;
        } else code = Reason.Code.TARGET_REACHED;
        return new Reason(code, plannedSets, done.size(), target, progression.minRir(), numbers);
    }

    private static Target next(Progression progression, int repsMin, int repsMax, Done set, boolean up) {
        if (up && set.hasLoad()) return new Target(set.weightKg().add(progression.stepKg()).min(HEAVIEST_KG), repsMin);
        if (progression.rule() == Progression.Rule.LINEAR && set.hasLoad()) return new Target(set.weightKg(), Math.max(set.reps(), repsMin));
        // One more up to the top; who already went over it is not asked for less.
        return new Target(set.weightKg(), set.reps() < repsMax ? set.reps() + 1 : set.reps());
    }
}
