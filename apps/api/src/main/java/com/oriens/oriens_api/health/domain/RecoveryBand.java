package com.oriens.oriens_api.health.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** The bands of the body map, chosen by the whole percentage: 35.5% rounds to 36% and is already recovering. */
public enum RecoveryBand {
    FATIGUED, RECOVERING, READY;

    static RecoveryBand of(BigDecimal percent) {
        int whole = percent.setScale(0, RoundingMode.HALF_UP).intValueExact();
        if (whole <= 35) return FATIGUED;
        return whole < 80 ? RECOVERING : READY;
    }
}
