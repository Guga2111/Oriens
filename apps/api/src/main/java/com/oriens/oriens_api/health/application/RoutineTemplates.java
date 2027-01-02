package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.domain.RoutineMode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/** The routines the app suggests. The person reviews one and saves it as their own. */
@Service
@RequiredArgsConstructor
public class RoutineTemplates {
    private static final int MONDAY = 1, TUESDAY = 2, WEDNESDAY = 3, THURSDAY = 4, FRIDAY = 5;

    private record Exercise(String sourceId, int sets, int repsMin, int repsMax) {}
    private record Workout(String name, List<Integer> weekdays, List<Exercise> exercises) {}
    private record Template(String key, String name, RoutineMode mode, List<Workout> workouts) {}

    private static final List<Template> ALL = List.of(
        new Template("PPL", "PPL Hipertrofia", RoutineMode.SEQUENTIAL, List.of(
            new Workout("Push — Peito, Ombro e Tríceps", List.of(), List.of(
                new Exercise("barbell-bench-press", 4, 6, 10), new Exercise("dumbbell-incline-bench-press", 3, 8, 12),
                new Exercise("dumbbell-seated-shoulder-press", 3, 8, 12), new Exercise("dumbbell-lateral-raise", 3, 12, 15),
                new Exercise("cable-rope-triceps-pushdown", 3, 10, 15))),
            new Workout("Pull — Costas e Bíceps", List.of(), List.of(
                new Exercise("lat-pulldown", 4, 8, 12), new Exercise("barbell-bent-over-row", 3, 6, 10),
                new Exercise("cable-seated-row", 3, 8, 12), new Exercise("cable-face-pull", 3, 12, 15),
                new Exercise("ez-bar-curl", 3, 8, 12))),
            new Workout("Legs — Pernas e Panturrilhas", List.of(), List.of(
                new Exercise("barbell-back-squat", 4, 6, 10), new Exercise("barbell-romanian-deadlift", 3, 8, 12),
                new Exercise("leg-press", 3, 10, 15), new Exercise("lying-leg-curl", 3, 10, 15),
                new Exercise("machine-standing-calf-raise", 4, 10, 15))))),
        new Template("UPPER_LOWER", "Upper / Lower 4×", RoutineMode.FIXED_DAYS, List.of(
            new Workout("Upper — Superiores", List.of(MONDAY, THURSDAY), List.of(
                new Exercise("barbell-bench-press", 4, 6, 10), new Exercise("barbell-bent-over-row", 4, 6, 10),
                new Exercise("dumbbell-seated-shoulder-press", 3, 8, 12), new Exercise("lat-pulldown", 3, 8, 12),
                new Exercise("ez-bar-curl", 3, 10, 12), new Exercise("cable-triceps-pushdown", 3, 10, 12))),
            new Workout("Lower — Inferiores", List.of(TUESDAY, FRIDAY), List.of(
                new Exercise("barbell-back-squat", 4, 6, 10), new Exercise("barbell-romanian-deadlift", 3, 8, 12),
                new Exercise("leg-extension", 3, 10, 15), new Exercise("seated-leg-curl", 3, 10, 15),
                new Exercise("machine-standing-calf-raise", 4, 10, 15))))),
        new Template("FULL_BODY", "Full Body 3×", RoutineMode.FIXED_DAYS, List.of(
            new Workout("Full Body — Corpo inteiro", List.of(MONDAY, WEDNESDAY, FRIDAY), List.of(
                new Exercise("barbell-back-squat", 3, 6, 10), new Exercise("barbell-bench-press", 3, 6, 10),
                new Exercise("lat-pulldown", 3, 8, 12), new Exercise("barbell-romanian-deadlift", 3, 8, 12),
                new Exercise("dumbbell-seated-shoulder-press", 3, 8, 12), new Exercise("cable-kneeling-crunch", 3, 10, 15))))));

    private final ExerciseLibrary library;

    @Transactional(readOnly = true)
    public List<TemplateView> list() {
        Map<String, ExerciseSummary> exercises = library.catalogBySource(
            ALL.stream().flatMap(template -> template.workouts().stream()).flatMap(workout -> workout.exercises().stream()).map(Exercise::sourceId).distinct().toList());
        return ALL.stream().map(template -> new TemplateView(template.key(), template.name(), template.mode(), template.workouts().stream()
            .map(workout -> new TemplateWorkout(workout.name(), workout.weekdays(), workout.exercises().stream().flatMap(e -> view(e, exercises)).toList()))
            .toList())).toList();
    }

    /** The catalogue loads right after the API starts to answer; until then its exercises are missing here. */
    private static Stream<TemplateExercise> view(Exercise e, Map<String, ExerciseSummary> exercises) {
        return Stream.ofNullable(exercises.get(e.sourceId())).map(summary -> new TemplateExercise(summary, e.sets(), e.repsMin(), e.repsMax()));
    }
}
