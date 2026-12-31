package com.oriens.oriens_api.health.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** The estimated weight for a single repetition, by Epley, in tenths of a kilogram: 80 kg × 8 is 101.3 kg. */
public final class OneRepMax {
    private static final BigDecimal THIRTY = new BigDecimal(30);

    private OneRepMax() {}

    public static BigDecimal of(BigDecimal weightKg, int reps) {
        if (reps == 1) return weightKg.setScale(1, RoundingMode.HALF_UP);
        return weightKg.multiply(THIRTY.add(new BigDecimal(reps))).divide(THIRTY, 1, RoundingMode.HALF_UP);
    }
}
