package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.DietChoice;
import com.oriens.oriens_api.health.application.MealPlanDraft;
import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.health.web.FoodCommands.NutritionInput;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

/** Request bodies of the plan, diary and water routes. */
public final class DietCommands {
    private static final String CHARACTERS = "Remova os caracteres inválidos.";
    private static final String QUANTITY = "Informe uma quantidade de 0,01 a 9999,99, com até duas casas decimais.";
    private static final String ITEMS = "Uma refeição tem até 40 itens.";
    private static final String WATER = "Informe de 1 a " + WaterLog.MAX_ML + " ml.";

    private DietCommands() {}

    /**
     * One of three things. With {@code itemId}, an item that the meal already has, with the values it recorded and, when it
     * comes, another {@code quantity}. With {@code source} and {@code originId}, a food or a saved meal with the values of
     * now: {@code portion} is the name of one of the portions of the food and, without it, the quantity is in grams or
     * millilitres; a saved meal is counted in meals. With the source QUICK, only in a day, {@code nutrition} and maybe a
     * {@code name}.
     */
    @Schema(name = "HealthDietItemInput")
    public record DietItemInput(
        Long itemId,
        DietSource source,
        Long originId,
        @Positive(message = QUANTITY) @Digits(integer = 4, fraction = 2, message = QUANTITY) BigDecimal quantity,
        String portion,
        @Size(max = CustomFood.NAME_MAX, message = "Use até " + CustomFood.NAME_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        @Valid NutritionInput nutrition
    ) {
        public DietItemInput { name = name == null || name.isBlank() ? null : name.strip(); }

        DietChoice choice() {
            if (itemId != null) return new DietChoice.Keep(itemId, quantity);
            if (source == null) throw invalid("source", "Escolha a origem do alimento.");
            if (source == DietSource.QUICK) {
                if (nutrition == null) throw invalid("nutrition", "Informe as calorias.");
                return new DietChoice.Quick(name, nutrition.nutrition());
            }
            if (originId == null) throw invalid("originId", "Escolha um alimento.");
            if (quantity == null) throw invalid("quantity", QUANTITY);
            return source == DietSource.SAVED_MEAL ? new DietChoice.Meal(originId, quantity)
                : new DietChoice.Food(FoodRef.of(FoodSource.valueOf(source.name()), originId), quantity, portion);
        }

        private DietChoice planned() {
            if (itemId == null && source == DietSource.QUICK) throw invalid("source", "O lançamento rápido entra só no dia, não no cardápio.");
            return choice();
        }

        private static WorkDomainException invalid(String field, String message) {
            return new WorkDomainException("INVALID_REQUEST", field, message);
        }
    }

    /** The whole meal: an item that does not come is taken out, and an empty list means that the person did not eat. */
    @Schema(name = "HealthDietMealInput")
    public record DietMealInput(
        @NotNull(message = "Informe os alimentos.") @Size(max = 40, message = ITEMS)
        List<@NotNull(message = "Escolha um alimento.") @Valid DietItemInput> items
    ) {
        List<DietChoice> choices() { return items.stream().map(DietItemInput::choice).toList(); }
    }

    /** The whole plan. {@code weekdays} are ISO days, 1 for Monday, and leave the plan that had them. A meal left out is empty. */
    @Schema(name = "HealthMealPlanInput")
    public record MealPlanInput(
        @NotBlank(message = "Informe o nome do cardápio.") @Size(max = MealPlan.NAME_MAX, message = "Use até " + MealPlan.NAME_MAX + " caracteres.")
        @Pattern(regexp = "\\P{Cntrl}*", message = CHARACTERS) String name,
        List<@NotNull(message = "Escolha um dia.") @Min(value = 1, message = "Use dias de 1 a 7.") @Max(value = 7, message = "Use dias de 1 a 7.") Integer> weekdays,
        @NotNull(message = "Informe as refeições.") @Size(max = 5, message = "Um cardápio tem até 5 refeições.")
        List<@NotNull(message = "Informe a refeição.") @Valid PlanMealInput> meals
    ) {
        public MealPlanInput { name = name == null ? null : name.strip(); }

        MealPlanDraft draft() {
            if (meals.stream().map(PlanMealInput::meal).distinct().count() < meals.size())
                throw new WorkDomainException("INVALID_REQUEST", "meals", "Cada refeição aparece uma vez no cardápio.");
            return new MealPlanDraft(name, weekdays == null ? List.of() : weekdays.stream().distinct().sorted().toList(), meals.stream()
                .flatMap(meal -> meal.items().stream().map(item -> new MealPlanDraft.Item(meal.meal(), item.planned()))).toList());
        }
    }

    @Schema(name = "HealthMealPlanMealInput")
    public record PlanMealInput(
        @NotNull(message = "Informe a refeição.") MealSlot meal,
        @NotNull(message = "Informe os alimentos.") @Size(max = 40, message = ITEMS)
        List<@NotNull(message = "Escolha um alimento.") @Valid DietItemInput> items
    ) {}

    /** Without {@code planId}, the day has no plan. */
    @Schema(name = "HealthDayPlanInput")
    public record DayPlanInput(Long planId) {}

    @Schema(name = "HealthMealStatusInput")
    public record MealStatusInput(@NotNull(message = "Informe a resposta da refeição.") MealStatus status) {}

    @Schema(name = "HealthWaterInput")
    public record WaterInput(
        @NotNull(message = WATER) @Min(value = 1, message = WATER) @Max(value = WaterLog.MAX_ML, message = WATER) Integer amountMl
    ) {}
}
