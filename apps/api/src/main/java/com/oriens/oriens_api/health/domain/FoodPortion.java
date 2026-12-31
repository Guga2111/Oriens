package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;

/** A portion of a food: {@code amount} is in the unit of the food, and 1 when that unit is the portion itself. */
@Schema(name = "HealthFoodPortion")
public record FoodPortion(String name, BigDecimal amount, PortionOrigin origin) {}
