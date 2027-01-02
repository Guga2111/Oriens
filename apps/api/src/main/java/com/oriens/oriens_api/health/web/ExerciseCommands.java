package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.health.domain.CustomExercise;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.ExerciseDetails;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Request bodies of the exercise routes. */
public final class ExerciseCommands {
    private static final String CHARACTERS = "Remova os caracteres inválidos.";

    private ExerciseCommands() {}

    /** The whole exercise but its photos: an edit without a note, a link or secondary muscles removes them. */
    @Schema(name = "HealthExerciseInput")
    public record ExerciseInput(
        @NotBlank(message = "Informe o nome do exercício.")
        @Size(max = CustomExercise.NAME_MAX, message = "Use até " + CustomExercise.NAME_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        @NotNull(message = "Escolha o músculo primário.") MuscleGroup primaryMuscle,
        List<@NotNull(message = "Escolha um músculo.") MuscleGroup> secondaryMuscles,
        @NotNull(message = "Escolha o equipamento.") Equipment equipment,
        @Size(max = CustomExercise.NOTE_MAX, message = "Use até " + CustomExercise.NOTE_MAX + " caracteres.")
        @Pattern(regexp = "[^\\x00]*", message = CHARACTERS) String note,
        @Size(max = CustomExercise.LINK_MAX, message = "Use um endereço de até " + CustomExercise.LINK_MAX + " caracteres.") String link
    ) {
        public ExerciseInput {
            name = name == null ? null : name.strip();
            note = plain(note);
            link = plain(link);
        }

        ExerciseDetails details() {
            return new ExerciseDetails(name, primaryMuscle, secondaryMuscles == null ? List.of() : secondaryMuscles, equipment, note, link);
        }
    }

    private static String plain(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
