package com.oriens.oriens_api.health.application;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * What a weighing would do, before it is saved: {@code trendKg} is the trend it would give to its day. {@code previous} is
 * the last weighing before that day, null when there is none, and is where the trend comes from.
 */
@Schema(name = "HealthWeightPreview")
public record WeightPreview(LocalDate weighedOn, BigDecimal trendKg, WeightView previous) {}
