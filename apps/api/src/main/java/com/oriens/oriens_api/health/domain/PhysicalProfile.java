package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Period;

/**
 * The physical data and the goal of the first steps. {@code targetWeightKg} and {@code weeklyPaceKg}, always positive,
 * only exist when losing or gaining; without {@code manualKcal} the calories follow the calculation.
 */
@Schema(name = "HealthPhysicalProfile")
public record PhysicalProfile(Sex sex, LocalDate birthDate, int heightCm, ActivityLevel activityLevel, WeightGoal goal,
                              BigDecimal targetWeightKg, BigDecimal weeklyPaceKg, Integer manualKcal) {
    /** Complete years: one less while this year's birthday has not come. */
    public int ageOn(LocalDate day) {
        return Period.between(birthDate, day).getYears();
    }

    /** The weight that this height has at a body mass index. */
    public BigDecimal weightAtBmi(String bmi) {
        BigDecimal metres = BigDecimal.valueOf(heightCm, 2);
        return new BigDecimal(bmi).multiply(metres).multiply(metres);
    }
}
