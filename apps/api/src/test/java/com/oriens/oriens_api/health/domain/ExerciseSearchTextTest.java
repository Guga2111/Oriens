package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ExerciseSearchTextTest {
    @Test
    void theNameComesFirstWithoutCaseOrAccents() {
        assertThat(ExerciseSearchText.of("  Tríceps  na POLIA ", List.of("Tríceps pulley"), MuscleGroup.TRICEPS, Equipment.CABLE))
            .isEqualTo("triceps na polia\ntriceps pulley\ntriceps\ncabo");
    }

    @Test
    void aSearchIsSplitIntoItsWords() {
        assertThat(ExerciseSearchText.terms("  Rosca\tDIRETA rosca  bíceps ")).containsExactly("rosca", "direta", "biceps");
        assertThat(ExerciseSearchText.terms("a\u0000b\u00a0c")).as("control characters never reach the database").containsExactly("a", "b", "c");
        assertThat(ExerciseSearchText.terms("  ")).isEmpty();
        assertThat(ExerciseSearchText.terms(null)).isEmpty();
    }
}
