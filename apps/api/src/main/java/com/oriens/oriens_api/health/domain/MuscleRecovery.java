package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * How recovered a muscle is, from the effective sets of the last 72 hours (spec, "Boneco anatômico de fadiga"). Each
 * session gives its own recovery and the lowest one prevails; {@code session} says which one it was and why, and is null
 * when the muscle did not work in that time.
 */
@Schema(name = "HealthMuscleRecovery")
public record MuscleRecovery(MuscleGroup muscle, BigDecimal recoveryPercent, RecoveryBand band, SessionLoad session) {
    /** The longest window: a set older than this no longer weighs on any muscle. */
    public static final Duration LONGEST_WINDOW = Duration.ofHours(72);
    private static final BigDecimal SHORTEST_HOURS = new BigDecimal(36);
    private static final BigDecimal HOURS_PER_SET = new BigDecimal(3);
    private static final BigDecimal SUPPORT_WEIGHT = new BigDecimal("0.5");
    private static final BigDecimal FULL = new BigDecimal("100.0");

    /** An effective set that was done, with the muscles its exercise had in the session. */
    public record Stimulus(Long sessionId, String sessionName, MuscleGroup primary, List<MuscleGroup> secondary, Instant completedAt) {
        private BigDecimal weightOn(MuscleGroup muscle) { return MuscleRecovery.weightOn(muscle, primary, secondary); }
    }

    /** How much of an effective set counts for the muscle: a whole one in the primary and half in a secondary. */
    public static BigDecimal weightOn(MuscleGroup muscle, MuscleGroup primary, List<MuscleGroup> secondary) {
        if (primary == muscle) return BigDecimal.ONE;
        return secondary.contains(muscle) ? SUPPORT_WEIGHT : BigDecimal.ZERO;
    }

    /** What one session did to the muscle. {@code trainedAt} is its last set for it, when the recovery starts. */
    @Schema(name = "HealthMuscleSessionLoad")
    public record SessionLoad(Long sessionId, String sessionName, Instant trainedAt, BigDecimal equivalentSets, BigDecimal windowHours) {
        private BigDecimal recoveryAt(Instant now) {
            BigDecimal elapsed = new BigDecimal(Math.max(0, Duration.between(trainedAt, now).toMillis()));
            BigDecimal window = windowHours.multiply(new BigDecimal(Duration.ofHours(1).toMillis()));
            return elapsed.multiply(FULL).divide(window, 1, RoundingMode.HALF_UP).min(FULL);
        }
    }

    /** Every muscle, in the order of the groups. */
    public static List<MuscleRecovery> of(List<Stimulus> stimuli, Instant now) {
        return Arrays.stream(MuscleGroup.values()).map(muscle -> of(muscle, stimuli, now)).toList();
    }

    private static MuscleRecovery of(MuscleGroup muscle, List<Stimulus> stimuli, Instant now) {
        Map<Long, SessionLoad> loads = new LinkedHashMap<>();
        for (Stimulus stimulus : stimuli) {
            BigDecimal weight = stimulus.weightOn(muscle);
            if (weight.signum() > 0 && stimulus.completedAt().isAfter(now.minus(LONGEST_WINDOW)))
                loads.merge(stimulus.sessionId(), load(stimulus, weight), MuscleRecovery::add);
        }
        Comparator<SessionLoad> mostFatigued = Comparator.<SessionLoad, BigDecimal>comparing(load -> load.recoveryAt(now))
            .thenComparing(SessionLoad::trainedAt, Comparator.reverseOrder());
        SessionLoad prevailing = loads.values().stream().min(mostFatigued).orElse(null);
        BigDecimal percent = prevailing == null ? FULL : prevailing.recoveryAt(now);
        return new MuscleRecovery(muscle, percent, RecoveryBand.of(percent), prevailing);
    }

    private static SessionLoad load(Stimulus stimulus, BigDecimal sets) {
        return new SessionLoad(stimulus.sessionId(), stimulus.sessionName(), stimulus.completedAt(), sets, windowHours(sets));
    }

    private static SessionLoad add(SessionLoad a, SessionLoad b) {
        BigDecimal sets = a.equivalentSets().add(b.equivalentSets());
        Instant last = a.trainedAt().isAfter(b.trainedAt()) ? a.trainedAt() : b.trainedAt();
        return new SessionLoad(a.sessionId(), a.sessionName(), last, sets, windowHours(sets));
    }

    /** clamp(36 + 3 × sets, 36, 72); there is no lower side to clamp, as the sets are never negative. */
    static BigDecimal windowHours(BigDecimal equivalentSets) {
        return SHORTEST_HOURS.add(HOURS_PER_SET.multiply(equivalentSets)).min(new BigDecimal(LONGEST_WINDOW.toHours()));
    }
}
