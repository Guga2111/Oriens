package com.oriens.oriens_api.health.domain;

import java.math.BigDecimal;
import java.util.List;

/** What the person writes about a set. One that was done has weight and repetitions, and so do its {@code drops}, if it is a drop set. */
public record SetData(SetType type, BigDecimal weightKg, Integer reps, Integer rir, boolean done, List<SetDrop> drops) {}
