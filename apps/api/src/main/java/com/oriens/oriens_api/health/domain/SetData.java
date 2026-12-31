package com.oriens.oriens_api.health.domain;

import java.math.BigDecimal;

/** What the person writes about a set. A set that was done has weight and repetitions. */
public record SetData(SetType type, BigDecimal weightKg, Integer reps, Integer rir, boolean done) {}
