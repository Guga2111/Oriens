package com.oriens.oriens_api.health.application;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;

/**
 * The weighings of a period, latest first. {@code latest} and {@code weeklyPace} are about today, whatever the period:
 * the trend of {@code latest} is the current one, and it is null while there is no weighing.
 */
@Schema(name = "HealthWeightHistory")
public record WeightHistoryView(LocalDate startDate, LocalDate endDate, List<WeightView> weights, WeightView latest,
                                WeeklyPace weeklyPace) {}
