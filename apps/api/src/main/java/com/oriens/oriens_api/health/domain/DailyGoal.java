package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/** The goals of each day from {@code startsOn} until the next row, as the plan calculated them then. */
@Entity
@Table(name = "health_daily_goal")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DailyGoal {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private LocalDate startsOn;
    @Column(nullable = false) private int kcal;
    @Column(name = "protein_g", nullable = false) private int proteinG;
    @Column(name = "carbs_g", nullable = false) private int carbsG;
    @Column(name = "fat_g", nullable = false) private int fatG;
    @Column(name = "fiber_g", nullable = false) private int fiberG;
    @Column(nullable = false) private int waterMl;

    public DailyGoal(Long userId, HealthPlan plan) {
        this.userId = userId;
        this.startsOn = plan.calculatedOn();
        follow(plan);
    }

    /** Another edit of the profile on the same day: the last one stays. */
    public void follow(HealthPlan plan) {
        kcal = plan.kcal();
        proteinG = plan.proteinG();
        carbsG = plan.carbsG();
        fatG = plan.fatG();
        fiberG = plan.fiberG();
        waterMl = plan.waterMl();
    }
}
