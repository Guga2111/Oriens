package com.oriens.oriens_api.health.domain;

/** What a routine asks of an exercise. Without a progression, drop sets or a superset, those are null. */
public record ExercisePlan(int sets, int repsMin, int repsMax, Progression progression, DropPlan dropSet, Integer superset) {}
