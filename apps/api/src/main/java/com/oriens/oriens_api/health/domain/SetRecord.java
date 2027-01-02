package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;

/**
 * What a set achieved against everything done before it in the same exercise. {@code previousKg} is the record it beat,
 * in the measure of the type, and is null in the first set with weight, when there was nothing to beat.
 */
@Schema(name = "HealthSetRecord")
public record SetRecord(Type type, BigDecimal valueKg, BigDecimal previousKg) {
    /** A set that beats both records is a WEIGHT one. */
    public enum Type { FIRST, WEIGHT, ESTIMATED_ONE_REP_MAX }
}
