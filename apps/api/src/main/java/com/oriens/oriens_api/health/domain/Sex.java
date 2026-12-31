package com.oriens.oriens_api.health.domain;

import lombok.Getter;

/** Enters only the energy formula (Mifflin-St Jeor) and the lowest daily calories. */
@Getter
public enum Sex {
    FEMALE(-161, 1200), MALE(5, 1500);

    private final int formulaOffset;
    private final int minimumKcal;

    Sex(int formulaOffset, int minimumKcal) {
        this.formulaOffset = formulaOffset;
        this.minimumKcal = minimumKcal;
    }
}
