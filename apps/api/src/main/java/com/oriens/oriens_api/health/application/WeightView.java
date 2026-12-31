package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.WeightLog;
import com.oriens.oriens_api.health.domain.WeightTrend;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;

/** The weighing of one day with the trend on it; {@code version} goes to the If-Match of an edit or a removal. */
@Schema(name = "HealthWeight")
public record WeightView(Long id, long version, LocalDate weighedOn, BigDecimal weightKg, BigDecimal trendKg, String note) {
    static WeightView of(WeightLog log, WeightTrend trend) {
        return new WeightView(log.getId(), log.getVersion(), log.getWeighedOn(), log.getWeightKg(),
            trend.on(log.getWeighedOn()).orElseThrow(), log.getNote());
    }
}
