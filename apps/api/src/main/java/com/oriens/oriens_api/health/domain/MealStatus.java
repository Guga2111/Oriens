package com.oriens.oriens_api.health.domain;

/** Only an EATEN meal counts in calories, nutrients and averages. A PENDING one has no answer yet. */
public enum MealStatus { PENDING, EATEN, SKIPPED }
