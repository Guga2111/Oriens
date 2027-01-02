package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.ExercisePlan;
import com.oriens.oriens_api.health.domain.ExerciseRef;
import com.oriens.oriens_api.health.domain.RoutineMode;

import java.util.List;

/** The whole content of a routine, as the person writes it. */
public record RoutineDraft(String name, RoutineMode mode, List<Workout> workouts) {
    /** An id keeps a workout that the routine already has, with its history in the rotation; without one, it is new. */
    public record Workout(Long id, String name, List<Integer> weekdays, List<Exercise> exercises) {}

    public record Exercise(ExerciseRef exercise, ExercisePlan plan) {}
}
