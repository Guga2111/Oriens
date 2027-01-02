package com.oriens.oriens_api.health.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Which food a row is about: exactly one of the three columns has a value. */
@Embeddable
public record FoodRef(@Column(name = "taco_food_id") Long tacoFoodId,
                      @Column(name = "open_food_facts_id") Long openFoodFactsId,
                      @Column(name = "custom_food_id") Long customFoodId) {
    public static FoodRef of(FoodSource source, Long id) {
        return switch (source) {
            case TACO -> new FoodRef(id, null, null);
            case OPEN_FOOD_FACTS -> new FoodRef(null, id, null);
            case CUSTOM -> new FoodRef(null, null, id);
        };
    }

    public FoodSource source() {
        if (tacoFoodId != null) return FoodSource.TACO;
        return openFoodFactsId != null ? FoodSource.OPEN_FOOD_FACTS : FoodSource.CUSTOM;
    }

    public Long id() {
        return switch (source()) {
            case TACO -> tacoFoodId;
            case OPEN_FOOD_FACTS -> openFoodFactsId;
            case CUSTOM -> customFoodId;
        };
    }
}
