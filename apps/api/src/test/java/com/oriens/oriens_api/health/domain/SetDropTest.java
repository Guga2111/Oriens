package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SetDropTest {
    /** The example of the rules: 60 kg, 47.5 and 37.5. */
    @Test
    void withoutALastTimeEachStageHasTwentyPercentLess() {
        assertThat(SetDrop.planned(2, new BigDecimal("60"), 10, List.of())).isEqualTo(drops("47.5x10", "37.5x10"));
    }

    @Test
    void theReductionsOfTheLastTimeComeFirst() {
        assertThat(SetDrop.planned(1, new BigDecimal("60"), 10, drops("45x8", "35x6"))).isEqualTo(drops("45x8"));
        assertThat(SetDrop.planned(2, new BigDecimal("60"), 10, drops("45x8"))).isEqualTo(drops("45x8", "35x8"));
        assertThat(SetDrop.planned(0, new BigDecimal("60"), 10, drops("45x8"))).isEmpty();
    }

    @Test
    void thereIsNoWeightToSuggestBeforeTheFirstOneNorBelowZero() {
        assertThat(SetDrop.planned(2, null, 8, List.of())).containsExactly(new SetDrop(null, 8), new SetDrop(null, 8));
        assertThat(SetDrop.planned(3, BigDecimal.ZERO, 8, List.of())).isEmpty();
        assertThat(SetDrop.planned(3, new BigDecimal("3"), 8, List.of())).isEqualTo(drops("0x8"));
    }

    @Test
    void eachStageIsLighterThanTheOneBefore() {
        assertThat(SetDrop.descend(new BigDecimal("60"), drops("45x8", "35x6"))).isTrue();
        assertThat(SetDrop.descend(new BigDecimal("60"), drops("60x8"))).isFalse();
        assertThat(SetDrop.descend(new BigDecimal("60"), drops("45x8", "45x6"))).isFalse();
        assertThat(SetDrop.descend(new BigDecimal("60"), List.of(new SetDrop(null, 8), new SetDrop(new BigDecimal("70"), 8)))).isFalse();
        assertThat(SetDrop.descend(null, List.of(new SetDrop(null, 8)))).isTrue();
    }

    private static List<SetDrop> drops(String... stages) {
        return Arrays.stream(stages).map(stage -> stage.split("x")).map(s -> new SetDrop(new BigDecimal(s[0]), Integer.valueOf(s[1]))).toList();
    }
}
