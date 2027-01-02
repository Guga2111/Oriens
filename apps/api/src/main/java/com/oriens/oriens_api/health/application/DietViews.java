package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietItems.Item;
import com.oriens.oriens_api.health.application.FoodViews.Attribution;
import com.oriens.oriens_api.health.application.FoodViews.MealPhotoLink;
import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.stream.Stream;

/** What the plan, diary and water routes answer. The attributions must be shown with the foods, with their links. */
public final class DietViews {
    private DietViews() {}

    /**
     * {@code nutrition} is the sum of what is known, and null when there is nothing to sum. {@code missing} names the
     * nutrients that some part does not tell, whose sum is then lower than the real one.
     */
    @Schema(name = "HealthIntake")
    public record Intake(Nutrition nutrition, List<Nutrient> missing) {
        static final Intake NONE = new Intake(null, List.of());

        static Intake of(Collection<DietItem> items) {
            if (items.isEmpty()) return NONE;
            return new Intake(Nutrition.sum(items.stream().map(DietItem::nutrition).toList()),
                Stream.of(Nutrient.values()).filter(nutrient -> items.stream().anyMatch(item -> item.missing().contains(nutrient))).toList());
        }
    }

    /**
     * An item as it was when it was chosen. {@code originId} is the id of the food or of the saved meal within
     * {@code source}, and null in a quick entry and when the person deleted the origin. {@code quantity} is in portions or,
     * with a null {@code portion}, in {@code unit}; {@code nutrition} is of the whole quantity and {@code baseNutrition} of
     * {@code baseAmount}, to calculate another one.
     */
    @Schema(name = "HealthDietItem")
    public record DietItemView(Long id, DietSource source, Long originId, String name, String brand, FoodUnit unit, BigDecimal quantity, String portion,
                               BigDecimal portionAmount, Nutrition nutrition, List<Nutrient> missing, BigDecimal baseAmount, Nutrition baseNutrition,
                               MealPhotoLink photo) {
        static DietItemView of(Item item, MealPhotoLink photo) {
            DietItem content = item.content();
            return new DietItemView(item.id(), content.source(), content.originId(), content.name(), content.brand(), content.unit(), content.quantity(),
                content.portionName(), content.portionAmount(), content.nutrition(), content.missing(), content.unit().getBase(), content.base(), photo);
        }
    }

    /**
     * {@code weekdays} are ISO days, 1 for Monday; no other plan has them. {@code meals} has the five meals of a day, also
     * the empty ones. {@code version} goes to the If-Match of an edit or a removal.
     */
    @Schema(name = "HealthMealPlan")
    public record MealPlanView(Long id, long version, String name, List<Integer> weekdays, Intake intake, List<PlanMealView> meals,
                               List<Attribution> attributions) {}

    @Schema(name = "HealthMealPlanMeal")
    public record PlanMealView(MealSlot meal, LocalTime endsAt, Intake intake, List<DietItemView> items) {}

    /**
     * A day with its five meals. {@code version} goes to the If-Match of a change of its plan, and the one of each meal
     * to a change of that meal. {@code intake} has only the EATEN meals. {@code goal} is the one in force on the day, null
     * when there was none.
     */
    @Schema(name = "HealthDietDay")
    public record DietDayView(LocalDate date, long version, DayPlanView plan, GoalView goal, Intake intake, List<DayMealView> meals,
                              WaterView water, List<Attribution> attributions) {}

    /** The plan of the day, with its name on it. {@code chosen} says that the person changed it only in this day. */
    @Schema(name = "HealthDietDayPlan")
    public record DayPlanView(Long id, String name, boolean chosen) {}

    /** {@code adjusted} says that the person changed the foods only in this day. */
    @Schema(name = "HealthDietDayMeal")
    public record DayMealView(MealSlot meal, LocalTime endsAt, long version, MealStatus status, boolean adjusted, Intake intake, List<DietItemView> items) {}

    /** {@code totalMl} is null when nothing was recorded. */
    @Schema(name = "HealthWater")
    public record WaterView(Integer totalMl, List<WaterLogView> logs) {}

    @Schema(name = "HealthWaterLog")
    public record WaterLogView(Long id, LocalDate day, int amountMl, Instant createdAt) {
        static WaterLogView of(WaterLog log) { return new WaterLogView(log.getId(), log.getDay(), log.getAmountMl(), log.getCreatedAt()); }
    }

    /** The planned meals whose time has passed without an answer, the latest day first. */
    @Schema(name = "HealthPendingMeals")
    public record PendingMealsView(int count, List<PendingDayView> days) {}

    @Schema(name = "HealthPendingMealsDay")
    public record PendingDayView(LocalDate date, List<PendingMealView> meals) {}

    @Schema(name = "HealthPendingMeal")
    public record PendingMealView(MealSlot meal, LocalTime endsAt, Intake intake) {}
}
