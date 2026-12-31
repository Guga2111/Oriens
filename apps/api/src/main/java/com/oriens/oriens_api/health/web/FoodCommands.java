package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.health.application.SavedMealDraft;
import com.oriens.oriens_api.health.domain.*;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

/** Request bodies of the food and meal routes. */
public final class FoodCommands {
    private static final String CHARACTERS = "Remova os caracteres inválidos.";
    private static final String AMOUNT = "Informe um número de 0 a 9999,9, com até uma casa decimal.";
    private static final String QUANTITY = "Informe uma quantidade de 0,01 a 9999,99, com até duas casas decimais.";

    private FoodCommands() {}

    /** The values of one portion. A nutrient left out is one the person does not know: it is not taken as zero. */
    @Schema(name = "HealthNutritionInput")
    public record NutritionInput(
        @NotNull(message = "Informe as calorias.") @PositiveOrZero(message = AMOUNT) @Digits(integer = 4, fraction = 1, message = AMOUNT) BigDecimal kcal,
        @PositiveOrZero(message = AMOUNT) @Digits(integer = 4, fraction = 1, message = AMOUNT) BigDecimal proteinG,
        @PositiveOrZero(message = AMOUNT) @Digits(integer = 4, fraction = 1, message = AMOUNT) BigDecimal carbsG,
        @PositiveOrZero(message = AMOUNT) @Digits(integer = 4, fraction = 1, message = AMOUNT) BigDecimal fatG,
        @PositiveOrZero(message = AMOUNT) @Digits(integer = 4, fraction = 1, message = AMOUNT) BigDecimal fiberG
    ) {
        Nutrition nutrition() {
            return new Nutrition(kcal, proteinG, carbsG, fatG, fiberG);
        }
    }

    /** The whole food: an edit without a nutrient removes it. */
    @Schema(name = "HealthCustomFoodInput")
    public record CustomFoodInput(
        @NotBlank(message = "Informe o nome do alimento.")
        @Size(max = CustomFood.NAME_MAX, message = "Use até " + CustomFood.NAME_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        @NotBlank(message = "Descreva a porção, como “1 unidade (120 g)”.")
        @Size(max = CustomFood.PORTION_MAX, message = "Use até " + CustomFood.PORTION_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String portion,
        @NotNull(message = "Informe as calorias.") @Valid NutritionInput nutrition
    ) {
        public CustomFoodInput {
            name = name == null ? null : name.strip();
            portion = portion == null ? null : portion.strip();
        }
    }

    /** The whole meal but its photo. */
    @Schema(name = "HealthSavedMealInput")
    public record SavedMealInput(
        @NotBlank(message = "Informe o nome da refeição.")
        @Size(max = SavedMeal.NAME_MAX, message = "Use até " + SavedMeal.NAME_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        @NotEmpty(message = "Adicione pelo menos um alimento.")
        @Size(max = SavedMeal.ITEMS_MAX, message = "Use até " + SavedMeal.ITEMS_MAX + " alimentos.")
        List<@NotNull(message = "Escolha um alimento.") @Valid MealItemInput> items
    ) {
        public SavedMealInput { name = name == null ? null : name.strip(); }

        SavedMealDraft draft() {
            return new SavedMealDraft(name, items.stream()
                .map(item -> new SavedMealDraft.Item(FoodRef.of(item.source(), item.foodId()), item.quantity(), item.portion())).toList());
        }
    }

    /** {@code portion} is the name of one of the portions of the food; without it, the quantity is in grams or millilitres. */
    @Schema(name = "HealthSavedMealItemInput")
    public record MealItemInput(
        @NotNull(message = "Escolha a origem do alimento.") FoodSource source,
        @NotNull(message = "Escolha um alimento.") Long foodId,
        @NotNull(message = QUANTITY) @Positive(message = QUANTITY) @Digits(integer = 4, fraction = 2, message = QUANTITY) BigDecimal quantity,
        String portion
    ) {}
}
