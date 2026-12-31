package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.health.application.RoutineDraft;
import com.oriens.oriens_api.health.domain.*;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

/** Request bodies of the workout routes. */
public final class WorkoutCommands {
    private static final String CHARACTERS = "Remova os caracteres inválidos.";
    private static final String NAME_SIZE = "Use até " + WorkoutRoutine.NAME_MAX + " caracteres.";

    private WorkoutCommands() {}

    /** The id is unique within its source only, as in the library. */
    @Schema(name = "HealthExerciseChoice")
    public record ExerciseChoice(@NotNull(message = "Informe a origem do exercício.") ExerciseSource source,
                                 @NotNull(message = "Escolha o exercício.") Long id) {
        ExerciseRef ref() { return ExerciseRef.of(source, id); }
    }

    /** The whole routine: an edit removes every workout and exercise that does not come. */
    @Schema(name = "HealthRoutineInput")
    public record RoutineInput(
        @NotBlank(message = "Informe o nome da ficha.") @Size(max = WorkoutRoutine.NAME_MAX, message = NAME_SIZE)
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        @NotNull(message = "Escolha entre rotação e dias fixos.") RoutineMode mode,
        @NotEmpty(message = "A ficha precisa de pelo menos um treino.") @Size(max = 14, message = "Uma ficha tem até 14 treinos.")
        List<@NotNull(message = "Informe o treino.") @Valid RoutineWorkoutInput> workouts
    ) {
        public RoutineInput { name = name == null ? null : name.strip(); }

        RoutineDraft draft() { return new RoutineDraft(name, mode, workouts.stream().map(RoutineWorkoutInput::draft).toList()); }
    }

    /** {@code id} keeps a workout that the routine already has. {@code weekdays} are ISO days, 1 for Monday. */
    @Schema(name = "HealthRoutineWorkoutInput")
    public record RoutineWorkoutInput(
        Long id,
        @NotBlank(message = "Informe o nome do treino.") @Size(max = WorkoutRoutine.NAME_MAX, message = NAME_SIZE)
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        List<@NotNull(message = "Escolha um dia.") @Min(value = 1, message = "Use dias de 1 a 7.") @Max(value = 7, message = "Use dias de 1 a 7.") Integer> weekdays,
        @Size(max = 30, message = "Um treino da ficha tem até 30 exercícios.")
        List<@NotNull(message = "Escolha o exercício.") @Valid RoutineExerciseInput> exercises
    ) {
        public RoutineWorkoutInput { name = name == null ? null : name.strip(); }

        private RoutineDraft.Workout draft() {
            return new RoutineDraft.Workout(id, name, weekdays == null ? List.of() : weekdays.stream().distinct().sorted().toList(),
                exercises == null ? List.of() : exercises.stream().map(RoutineExerciseInput::draft).toList());
        }
    }

    @Schema(name = "HealthRoutineExerciseInput")
    public record RoutineExerciseInput(
        @NotNull(message = "Escolha o exercício.") @Valid ExerciseChoice exercise,
        @NotNull(message = "Informe as séries.") @Min(value = 1, message = "Use de 1 a 20 séries.") @Max(value = 20, message = "Use de 1 a 20 séries.") Integer sets,
        @NotNull(message = "Informe as repetições.") @Min(value = 1, message = "Use de 1 a 100 repetições.") @Max(value = 100, message = "Use de 1 a 100 repetições.") Integer repsMin,
        @NotNull(message = "Informe as repetições.") @Min(value = 1, message = "Use de 1 a 100 repetições.") @Max(value = 100, message = "Use de 1 a 100 repetições.") Integer repsMax
    ) {
        private RoutineDraft.Exercise draft() { return new RoutineDraft.Exercise(exercise.ref(), sets, repsMin, repsMax); }
    }

    /** Without {@code workoutId}, a free session. {@code replacesSessionId} ends that session, if it is still under way. */
    @Schema(name = "HealthWorkoutSessionInput")
    public record SessionInput(Long workoutId, Long replacesSessionId) {}

    @Schema(name = "HealthSessionExercisesInput")
    public record SessionExercisesInput(
        @NotEmpty(message = "Escolha pelo menos um exercício.") @Size(max = 30, message = "Adicione até 30 exercícios por vez.")
        List<@NotNull(message = "Escolha o exercício.") @Valid ExerciseChoice> exercises) {
        List<ExerciseRef> refs() { return exercises.stream().map(ExerciseChoice::ref).toList(); }
    }

    @Schema(name = "HealthSessionExerciseSwap")
    public record SwapInput(@NotNull(message = "Escolha o exercício.") @Valid ExerciseChoice exercise) {}

    /** The whole set. One that is still to do may have no weight or repetitions yet; one without load has weight 0. */
    @Schema(name = "HealthWorkoutSetInput")
    public record SetInput(
        @NotNull(message = "Escolha o tipo da série.") SetType type,
        @DecimalMin(value = "0", message = "Informe uma carga entre 0 e 999 kg.") @DecimalMax(value = "999", message = "Informe uma carga entre 0 e 999 kg.")
        @Digits(integer = 3, fraction = 2, message = "Use até duas casas decimais.") BigDecimal weightKg,
        @Min(value = 1, message = "Use de 1 a 100 repetições.") @Max(value = 100, message = "Use de 1 a 100 repetições.") Integer reps,
        @Min(value = 0, message = "Use um RIR de 0 a 5.") @Max(value = 5, message = "Use um RIR de 0 a 5.") Integer rir,
        @NotNull(message = "Informe se a série foi feita.") Boolean done
    ) {
        SetData data() { return new SetData(type, weightKg, reps, rir, done); }
    }

    /** Without a text, the note is removed. */
    @Schema(name = "HealthExerciseNoteInput")
    public record NoteInput(
        @Size(max = CustomExercise.NOTE_MAX, message = "Use até " + CustomExercise.NOTE_MAX + " caracteres.")
        @Pattern(regexp = "[^\\x00]*", message = CHARACTERS) String note) {
        public NoteInput { note = note == null || note.isBlank() ? null : note.strip(); }
    }
}
