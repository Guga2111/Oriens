package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class NutritionTest {
    private static final Nutrition CHICKEN = nutrition("159", "32.0", "0", "2.5", "0");

    /** The example of the spec: 150 g of grilled chicken breast. */
    @Test
    void matchesTheExampleOfTheSpec() {
        assertThat(CHICKEN.of(new BigDecimal("150"), FoodUnit.G.getBase())).isEqualTo(nutrition("238.5", "48.0", "0.0", "3.8", "0.0"));
    }

    @Test
    void theFoodOfAPersonIsCountedInPortions() {
        assertThat(nutrition("242", "8.4", "34.2", "7.8", null).of(new BigDecimal("0.5"), FoodUnit.PORTION.getBase()))
            .isEqualTo(nutrition("121.0", "4.2", "17.1", "3.9", null));
    }

    @Test
    void aSumSaysWhatItDoesNotKnowInsteadOfTakingItAsZero() {
        List<Nutrition> parts = List.of(nutrition("100", "10", null, "1", null), nutrition("50", "5", "3", null, null));
        assertThat(Nutrition.sum(parts)).isEqualTo(nutrition("150", "15", "3", "1", null));
        assertThat(Nutrition.missing(parts)).containsExactly(Nutrient.CARBS, Nutrient.FAT, Nutrient.FIBER);
        assertThat(Nutrition.missing(List.of(CHICKEN))).isEmpty();
    }

    private static Nutrition nutrition(String kcal, String protein, String carbs, String fat, String fiber) {
        return new Nutrition(number(kcal), number(protein), number(carbs), number(fat), number(fiber));
    }

    private static BigDecimal number(String value) { return value == null ? null : new BigDecimal(value); }
}
