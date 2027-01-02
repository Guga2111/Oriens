package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.MuscleRecovery.Stimulus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

import static com.oriens.oriens_api.health.domain.MuscleGroup.*;
import static org.assertj.core.api.Assertions.assertThat;

class MuscleRecoveryTest {
    private static final Instant NOW = Instant.parse("2026-12-25T15:00:00Z");
    private final List<Stimulus> stimuli = new ArrayList<>();

    /** Yesterday at 18h, 12 sets for the chest, 8 of them with the triceps in support. Now it is noon. */
    @Test
    void matchesTheExampleOfTheSpec() {
        did(1, 8, Duration.ofHours(18), CHEST, SHOULDERS, TRICEPS);
        did(1, 4, Duration.ofHours(18), CHEST);
        did(0, 5, Duration.ofDays(4), QUADS);

        assertThat(at(CHEST)).isEqualTo("25.0 FATIGUED");
        assertThat(at(TRICEPS)).isEqualTo("37.5 RECOVERING");
        assertThat(at(QUADS)).isEqualTo("100.0 READY");
        MuscleRecovery chest = recovery(CHEST);
        assertThat(chest.session().equivalentSets()).isEqualByComparingTo("12");
        assertThat(chest.session().windowHours()).isEqualByComparingTo("72");
        assertThat(recovery(TRICEPS).session().equivalentSets()).isEqualByComparingTo("4");
        assertThat(recovery(QUADS).session()).isNull();
    }

    @ParameterizedTest
    @CsvSource({"0.5, 37.5", "1, 39", "4, 48", "11.5, 70.5", "12, 72", "12.5, 72", "40, 72"})
    void theWindowGrowsWithTheSetsUpTo72Hours(BigDecimal sets, BigDecimal hours) {
        assertThat(MuscleRecovery.windowHours(sets)).isEqualByComparingTo(hours);
    }

    /** The bands follow the whole percentage, rounded half up from the one decimal that the API shows. */
    @ParameterizedTest
    @CsvSource({"0, FATIGUED", "35.0, FATIGUED", "35.4, FATIGUED", "35.5, RECOVERING", "36.0, RECOVERING",
        "79.0, RECOVERING", "79.4, RECOVERING", "79.5, READY", "80.0, READY", "100, READY"})
    void theBandsHaveNoGapBetweenThem(BigDecimal percent, RecoveryBand band) {
        assertThat(RecoveryBand.of(percent)).isEqualTo(band);
    }

    /** With 12 sets the window is 72 hours: 0.1% is 259.2 seconds. */
    @ParameterizedTest
    @CsvSource({"91800, 35.4 FATIGUED", "92016, 35.5 RECOVERING", "205920, 79.4 RECOVERING", "206064, 79.5 READY", "259199, 100.0 READY", "259200, 100.0 READY"})
    void theBoundariesHoldFromTheElapsedTime(long seconds, String expected) {
        did(1, 12, Duration.ofSeconds(seconds), CHEST);
        assertThat(at(CHEST)).isEqualTo(expected);
    }

    @Test
    void overlappingSessionsCombineByTheHighestFatigueLeft() {
        did(1, 12, Duration.ofHours(30), CHEST);
        did(2, 1, Duration.ofHours(20), CHEST);
        assertThat(at(CHEST)).as("30/72 is below 20/39").isEqualTo("41.7 RECOVERING");
        assertThat(recovery(CHEST).session().sessionId()).isEqualTo(1);
        did(3, 1, Duration.ofHours(1), CHEST);
        assertThat(at(CHEST)).isEqualTo("2.6 FATIGUED");
        assertThat(recovery(CHEST).session().equivalentSets()).as("the sets of different sessions do not add up").isEqualByComparingTo("1");
    }

    @Test
    void theRecoveryStartsAtTheLastSetOfTheMuscleInTheSession() {
        did(1, 2, Duration.ofHours(20), CHEST);
        did(1, 2, Duration.ofHours(19), CHEST);
        did(1, 1, Duration.ofHours(18), BACK);
        assertThat(recovery(CHEST).session().trainedAt()).isEqualTo(NOW.minus(Duration.ofHours(19)));
        assertThat(recovery(BACK).session().trainedAt()).isEqualTo(NOW.minus(Duration.ofHours(18)));
    }

    @Test
    void withoutAnyTrainingEveryMuscleIsReadyInTheOrderOfTheGroups() {
        List<MuscleRecovery> all = MuscleRecovery.of(List.of(), NOW);
        assertThat(all).extracting(MuscleRecovery::muscle).containsExactly(MuscleGroup.values());
        assertThat(all).allMatch(recovery -> recovery.band() == RecoveryBand.READY && recovery.session() == null);
    }

    private void did(long session, int sets, Duration ago, MuscleGroup primary, MuscleGroup... secondary) {
        stimuli.addAll(Collections.nCopies(sets, new Stimulus(session, "Treino", primary, List.of(secondary), NOW.minus(ago))));
    }

    private MuscleRecovery recovery(MuscleGroup muscle) { return MuscleRecovery.of(stimuli, NOW).get(muscle.ordinal()); }

    private String at(MuscleGroup muscle) { return recovery(muscle).recoveryPercent() + " " + recovery(muscle).band(); }
}
