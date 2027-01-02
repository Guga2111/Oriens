package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.*;

/**
 * The records of an account, calculated from the effective sets in the order they were done. Nothing is stored, so
 * correcting or removing a set leaves every other record right. A set without weight neither makes nor beats a record.
 */
public final class PersonalRecords {
    /** An effective set that was done. */
    public record Effort(Long setId, Long sessionId, ExerciseRef exercise, BigDecimal weightKg, int reps) {
        BigDecimal oneRepMaxKg() { return OneRepMax.of(weightKg, reps); }
    }

    /** The heaviest weight and the highest estimated 1RM, not always of the same set. */
    @Schema(name = "HealthExerciseBest")
    public record Best(BigDecimal weightKg, BigDecimal estimatedOneRepMaxKg) {
        private static Best with(Best best, Effort effort) {
            return best == null ? new Best(effort.weightKg(), effort.oneRepMaxKg())
                : new Best(best.weightKg().max(effort.weightKg()), best.estimatedOneRepMaxKg().max(effort.oneRepMaxKg()));
        }
    }

    private final Map<Long, SetRecord> bySet = new HashMap<>();
    private final Map<ExerciseRef, NavigableMap<Long, Best>> untilSession = new HashMap<>();
    private final Map<ExerciseRef, Best> best = new HashMap<>();

    /** The efforts come in the order they were done, with all the past of each exercise. */
    public PersonalRecords(List<Effort> efforts) {
        for (Effort effort : efforts) {
            if (effort.weightKg().signum() == 0) continue;
            Best previous = best.get(effort.exercise());
            SetRecord record = compare(previous, effort);
            if (record != null) bySet.put(effort.setId(), record);
            best.put(effort.exercise(), Best.with(previous, effort));
            bestsOf(effort.exercise()).put(effort.sessionId(), best.get(effort.exercise()));
        }
    }

    /** Null when the set beat nothing. */
    public SetRecord of(Long setId) { return bySet.get(setId); }

    /** The best of the exercise until the session began; null when it had none. */
    public Best before(Long sessionId, ExerciseRef exercise) {
        Map.Entry<Long, Best> earlier = bestsOf(exercise).lowerEntry(sessionId);
        return earlier == null ? null : earlier.getValue();
    }

    private NavigableMap<Long, Best> bestsOf(ExerciseRef exercise) {
        return untilSession.computeIfAbsent(exercise, unused -> new TreeMap<>());
    }

    private static SetRecord compare(Best previous, Effort effort) {
        if (previous == null) return new SetRecord(SetRecord.Type.FIRST, effort.weightKg(), null);
        if (effort.weightKg().compareTo(previous.weightKg()) > 0)
            return new SetRecord(SetRecord.Type.WEIGHT, effort.weightKg(), previous.weightKg());
        if (effort.oneRepMaxKg().compareTo(previous.estimatedOneRepMaxKg()) > 0)
            return new SetRecord(SetRecord.Type.ESTIMATED_ONE_REP_MAX, effort.oneRepMaxKg(), previous.estimatedOneRepMaxKg());
        return null;
    }
}
