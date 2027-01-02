package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

import java.math.BigDecimal;

/** When the load of an exercise goes up, and by how much. {@code minRir} 0 means that the RIR never holds it. */
@Embeddable
public record Progression(@Enumerated(EnumType.STRING) @Column(name = "progression", length = 6) Rule rule,
                          @Column(name = "progression_step_kg", precision = 4, scale = 2) BigDecimal stepKg,
                          @Column(name = "progression_min_rir") Integer minRir) {
    /** LINEAR asks every set for the bottom of the range of repetitions, and DOUBLE for the top. */
    @Schema(name = "HealthProgressionRule")
    public enum Rule { LINEAR, DOUBLE }

    private static final BigDecimal DEFAULT_STEP_KG = new BigDecimal("2.5");
    private static final int DEFAULT_MIN_RIR = 1;

    /** What the person did not choose takes the default. */
    public static Progression of(Rule rule, BigDecimal stepKg, Integer minRir) {
        return new Progression(rule, stepKg == null ? DEFAULT_STEP_KG : stepKg, minRir == null ? Integer.valueOf(DEFAULT_MIN_RIR) : minRir);
    }
}
