package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.DailyGoal;
import com.oriens.oriens_api.health.domain.HealthPlan;
import com.oriens.oriens_api.health.domain.HealthProfile;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * The goals that each day had. A profile completed before this history existed has no row, and its plan stands from the
 * day it was calculated until the next edit, which writes that row too. Reading never writes.
 */
@Component
@RequiredArgsConstructor
class DailyGoals {
    private final DailyGoalRepository goals;
    private final HealthProfileRepository profiles;

    /** The goals of an account, by the day they began. */
    record History(List<DailyGoal> oldestFirst) {
        /** Null before the first ones: neither zero nor those of today. */
        DailyGoal on(LocalDate day) {
            return oldestFirst.reversed().stream().filter(goal -> !goal.getStartsOn().isAfter(day)).findFirst().orElse(null);
        }
    }

    History of(Long owner) {
        List<DailyGoal> rows = goals.findByUserIdOrderByStartsOn(owner);
        return new History(rows.isEmpty() ? profiles.findByUserId(owner).flatMap(DailyGoals::unrecorded).stream().toList() : rows);
    }

    /** To call before an edit replaces the plan of the profile. */
    void keepUnrecorded(HealthProfile profile) {
        if (goals.findByUserIdOrderByStartsOn(profile.getUserId()).isEmpty()) unrecorded(profile).ifPresent(goals::saveAndFlush);
    }

    /** With the account locked. Two edits on the same day leave the last one. */
    void record(Long owner, HealthPlan plan) {
        DailyGoal goal = goals.findByUserIdOrderByStartsOn(owner).stream().filter(row -> row.getStartsOn().equals(plan.calculatedOn())).findFirst()
            .orElseGet(() -> new DailyGoal(owner, plan));
        goal.follow(plan);
        goals.saveAndFlush(goal);
    }

    private static Optional<DailyGoal> unrecorded(HealthProfile profile) {
        return profile.isComplete() ? Optional.of(new DailyGoal(profile.getUserId(), plan(profile))) : Optional.empty();
    }

    static HealthPlan plan(HealthProfile profile) {
        return HealthPlan.of(profile.physical(), profile.getPlanWeightKg(), profile.getPlannedOn());
    }
}
