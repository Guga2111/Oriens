package com.oriens.oriens_api.health.application;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.Optional;

/** The trend of today against the one of 7 days ago. {@code changeKg}, negative when losing, only comes with AVAILABLE. */
@Schema(name = "HealthWeeklyPace")
public record WeeklyPace(WeeklyPaceStatus status, BigDecimal changeKg) {
    public enum WeeklyPaceStatus { AVAILABLE, INSUFFICIENT_DATA }

    static WeeklyPace of(Optional<BigDecimal> change) {
        return change.map(kg -> new WeeklyPace(WeeklyPaceStatus.AVAILABLE, kg))
            .orElseGet(() -> new WeeklyPace(WeeklyPaceStatus.INSUFFICIENT_DATA, null));
    }
}
