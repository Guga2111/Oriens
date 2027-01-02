package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** What a meal of a plan has. An edit writes the rows again, so an id never changes its content. */
@Entity
@Table(name = "health_meal_plan_item")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MealPlanItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false) private Long planId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, updatable = false, length = 9) private MealSlot meal;
    @Column(nullable = false, updatable = false) private int position;
    @Embedded private DietItem item;

    public MealPlanItem(Long userId, Long planId, MealSlot meal, int position, DietItem item) {
        this.userId = userId;
        this.planId = planId;
        this.meal = meal;
        this.position = position;
        this.item = item;
    }
}
