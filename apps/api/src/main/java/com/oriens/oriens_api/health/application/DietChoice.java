package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.FoodRef;
import com.oriens.oriens_api.health.domain.Nutrition;

import java.math.BigDecimal;

/** An item of a meal as the person writes it, in a plan or in a day. */
public sealed interface DietChoice {
    /** One that is already there, with the values it recorded. Without a quantity, it keeps its own. */
    record Keep(Long itemId, BigDecimal quantity) implements DietChoice {}

    /** A null portion means that the quantity is in grams or millilitres. */
    record Food(FoodRef food, BigDecimal quantity, String portion) implements DietChoice {}

    record Meal(Long savedMealId, BigDecimal quantity) implements DietChoice {}

    /** Values without a food; the name may be null. Only for a day. */
    record Quick(String name, Nutrition nutrition) implements DietChoice {}
}
