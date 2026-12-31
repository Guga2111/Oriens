package com.oriens.oriens_api.health.domain;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What the exercise is done with. The label only feeds the search. */
@Getter
@RequiredArgsConstructor
public enum Equipment {
    BARBELL("Barra"), DUMBBELL("Halter"), MACHINE("Máquina"), CABLE("Cabo"), KETTLEBELL("Kettlebell"), BAND("Elástico"),
    BODYWEIGHT("Peso corporal"), OTHER("Outro");

    private final String label;
}
