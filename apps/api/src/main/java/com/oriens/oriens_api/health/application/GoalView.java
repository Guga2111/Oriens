package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.DailyGoal;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

/** The goals of each day from {@code startsOn} until the next ones, as they were calculated then. */
@Schema(name = "HealthDailyGoal")
public record GoalView(LocalDate startsOn, int kcal, int proteinG, int carbsG, int fatG, int fiberG, int waterMl) {
    static GoalView of(DailyGoal goal) {
        return goal == null ? null : new GoalView(goal.getStartsOn(), goal.getKcal(), goal.getProteinG(), goal.getCarbsG(), goal.getFatG(),
            goal.getFiberG(), goal.getWaterMl());
    }
}
