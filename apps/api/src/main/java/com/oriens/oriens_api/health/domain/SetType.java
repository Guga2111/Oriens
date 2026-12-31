package com.oriens.oriens_api.health.domain;

/** Only an effective set counts for volume, records and fatigue. */
public enum SetType {
    WARMUP, WORKING, FAILURE;

    public boolean isEffective() { return this != WARMUP; }
}
