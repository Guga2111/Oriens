package com.oriens.oriens_api.health.domain;

import java.util.List;

/** What the owner writes about an exercise. The secondary muscles are kept once each, in the order of the groups. */
public record ExerciseDetails(String name, MuscleGroup primaryMuscle, List<MuscleGroup> secondaryMuscles, Equipment equipment,
                              String note, String link) {
    public ExerciseDetails {
        secondaryMuscles = secondaryMuscles.stream().distinct().sorted().toList();
    }
}
