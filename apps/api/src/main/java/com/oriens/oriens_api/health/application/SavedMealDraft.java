package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.FoodRef;

import java.math.BigDecimal;
import java.util.List;

/** A saved meal as the person writes it. A null portion means that the quantity is in grams or millilitres. */
public record SavedMealDraft(String name, List<Item> items) {
    public record Item(FoodRef food, BigDecimal quantity, String portion) {}
}
