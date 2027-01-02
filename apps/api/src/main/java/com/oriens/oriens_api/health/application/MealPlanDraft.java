package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.MealSlot;

import java.util.List;

/** A plan as the person writes it. The days are ISO ones, without repetition. */
public record MealPlanDraft(String name, List<Integer> weekdays, List<Item> items) {
    public record Item(MealSlot meal, DietChoice choice) {}
}
