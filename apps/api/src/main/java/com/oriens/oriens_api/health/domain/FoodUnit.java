package com.oriens.oriens_api.health.domain;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;

/** What the nutrients of a food refer to: 100 g, 100 ml or, in the food of a person, one portion. */
@Getter
@RequiredArgsConstructor
public enum FoodUnit {
    G(new BigDecimal(100)), ML(new BigDecimal(100)), PORTION(BigDecimal.ONE);

    private final BigDecimal base;
}
