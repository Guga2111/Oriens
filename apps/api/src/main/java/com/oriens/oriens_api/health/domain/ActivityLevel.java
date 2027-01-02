package com.oriens.oriens_api.health.domain;

import lombok.Getter;

import java.math.BigDecimal;

/** How much the person moves, as the factor over the resting energy. */
@Getter
public enum ActivityLevel {
    SEDENTARY("1.2"), LIGHT("1.375"), MODERATE("1.55"), HIGH("1.725");

    private final BigDecimal factor;

    ActivityLevel(String factor) { this.factor = new BigDecimal(factor); }
}
