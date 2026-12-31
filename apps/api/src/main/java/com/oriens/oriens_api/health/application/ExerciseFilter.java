package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.MuscleGroup;

/** What the library shows. Without {@code role}, a muscle matches as the main one or as support. */
public record ExerciseFilter(String query, MuscleGroup muscle, MuscleRole role, Equipment equipment) {
    private static final int QUERY_MAX = 100;

    /** PRIMARY is the focus of the exercise; SECONDARY only helps. */
    public enum MuscleRole { PRIMARY, SECONDARY }

    public ExerciseFilter {
        if (query != null && query.length() > QUERY_MAX)
            throw new WorkDomainException("INVALID_REQUEST", "q", "Busque com até " + QUERY_MAX + " caracteres.");
        if (role != null && muscle == null)
            throw new WorkDomainException("INVALID_REQUEST", "muscle", "Escolha o músculo para separar foco e apoio.");
    }
}
