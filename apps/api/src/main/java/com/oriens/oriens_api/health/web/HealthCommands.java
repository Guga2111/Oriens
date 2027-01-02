package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.health.domain.*;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Request bodies of the Health routes. Weights are in kg with up to 2 decimals. */
public final class HealthCommands {
    private static final String WEIGHT = "Informe um peso de 30 a 250 kg.";
    private static final String HEIGHT = "Informe a altura em cm, de 120 a 230.";
    private static final String PACE = "Informe o ritmo em kg por semana.";
    private static final String DECIMALS = "Use até duas casas decimais.";

    private HealthCommands() {}

    /**
     * The whole profile. {@code targetWeightKg} and {@code weeklyPaceKg} go with LOSE and GAIN only. {@code weightKg}
     * becomes today's weighing; it may be left out once there is a weighing.
     */
    @Schema(name = "HealthProfileInput")
    public record ProfileInput(
        @NotNull(message = "Escolha uma opção.") Sex sex,
        @NotNull(message = "Informe a data de nascimento.") LocalDate birthDate,
        @NotNull(message = HEIGHT) @Min(value = 120, message = HEIGHT) @Max(value = 230, message = HEIGHT) Integer heightCm,
        @NotNull(message = "Escolha a opção mais próxima.") ActivityLevel activityLevel,
        @NotNull(message = "Escolha um objetivo.") WeightGoal goal,
        @DecimalMin(value = "30", message = WEIGHT) @DecimalMax(value = "250", message = WEIGHT)
        @Digits(integer = 3, fraction = 2, message = DECIMALS) BigDecimal targetWeightKg,
        @Positive(message = PACE) @DecimalMax(value = "2.5", message = PACE)
        @Digits(integer = 1, fraction = 2, message = DECIMALS) BigDecimal weeklyPaceKg,
        Integer manualKcal,
        @DecimalMin(value = "30", message = WEIGHT) @DecimalMax(value = "250", message = WEIGHT)
        @Digits(integer = 3, fraction = 2, message = DECIMALS) BigDecimal weightKg
    ) {
        PhysicalProfile physical() {
            return new PhysicalProfile(sex, birthDate, heightCm, activityLevel, goal, targetWeightKg, weeklyPaceKg, manualKcal);
        }
    }

    /** Without {@code weighedOn}, the weighing is of today. */
    @Schema(name = "HealthWeightInput")
    public record WeightInput(
        @NotNull(message = WEIGHT) @DecimalMin(value = "30", message = WEIGHT) @DecimalMax(value = "250", message = WEIGHT)
        @Digits(integer = 3, fraction = 2, message = DECIMALS) BigDecimal weightKg,
        LocalDate weighedOn,
        @Size(max = WeightLog.NOTE_MAX, message = "Use até " + WeightLog.NOTE_MAX + " caracteres.")
        @Pattern(regexp = "[^\\x00]*", message = "Remova os caracteres inválidos.") String note
    ) {
        public WeightInput { note = plain(note); }
    }

    /** The day identifies the weighing and does not change. */
    @Schema(name = "HealthWeightEdit")
    public record WeightEdit(
        @NotNull(message = WEIGHT) @DecimalMin(value = "30", message = WEIGHT) @DecimalMax(value = "250", message = WEIGHT)
        @Digits(integer = 3, fraction = 2, message = DECIMALS) BigDecimal weightKg,
        @Size(max = WeightLog.NOTE_MAX, message = "Use até " + WeightLog.NOTE_MAX + " caracteres.")
        @Pattern(regexp = "[^\\x00]*", message = "Remova os caracteres inválidos.") String note
    ) {
        public WeightEdit { note = plain(note); }
    }

    private static String plain(String note) {
        return note == null || note.isBlank() ? null : note.strip();
    }
}
