package com.oriens.oriens_api.health.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Which exercise a row is about: exactly one of the two columns has a value. */
@Embeddable
public record ExerciseRef(@Column(name = "catalog_exercise_id") Long catalogExerciseId,
                          @Column(name = "custom_exercise_id") Long customExerciseId) {
    public static ExerciseRef of(ExerciseSource source, Long id) {
        return source == ExerciseSource.CATALOG ? new ExerciseRef(id, null) : new ExerciseRef(null, id);
    }

    public ExerciseSource source() { return catalogExerciseId != null ? ExerciseSource.CATALOG : ExerciseSource.CUSTOM; }

    public Long id() { return catalogExerciseId != null ? catalogExerciseId : customExerciseId; }
}
