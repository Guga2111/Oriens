package com.oriens.oriens_api.health.domain;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** The canonical groups of the spec, in the order the app lists them. The label only feeds the search. */
@Getter
@RequiredArgsConstructor
public enum MuscleGroup {
    CHEST("Peito"), BACK("Costas"), SHOULDERS("Ombros"), BICEPS("Bíceps"), TRICEPS("Tríceps"), QUADS("Quadríceps"),
    HAMSTRINGS("Posterior de coxa"), GLUTES("Glúteos"), CALVES("Panturrilhas"), CORE("Abdômen e core");

    private final String label;
}
