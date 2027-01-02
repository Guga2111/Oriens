package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** What the food and meal routes answer. Every photo address is relative to the API base, as the attachments' are. */
public final class FoodViews {
    private FoodViews() {}

    /**
     * A food to choose. The id is unique within its source only. {@code nutrition} is what {@code baseAmount} of
     * {@code unit} has, so a quantity of a portion has {@code nutrition × quantity × portion.amount / baseAmount}. A null
     * nutrient is one the source does not tell. Without portions, the food is measured only in its unit.
     */
    @Schema(name = "HealthFood")
    public record FoodView(FoodSource source, Long id, String name, String brand, String barcode, FoodUnit unit, BigDecimal baseAmount,
                           Nutrition nutrition, List<FoodPortion> portions) {}

    /** {@code nutrition} is that of one portion. {@code version} goes to the If-Match of an edit or a removal. */
    @Schema(name = "HealthCustomFood")
    public record CustomFoodView(Long id, long version, String name, String portion, Nutrition nutrition) {}

    /** The credit that the licence of the source demands. It must be shown with the foods, with its links. */
    @Schema(name = "HealthFoodAttribution")
    public record Attribution(FoodSource source, String title, String author, String url, String license, String licenseUrl, String changes) {}

    /**
     * The foods in the order of the sources: the person's own, the TACO and Open Food Facts. {@code partial} says that Open
     * Food Facts did not answer, with a {@code notice} to show; what came from it before may still be there.
     */
    @Schema(name = "HealthFoodSearch")
    public record FoodSearchView(List<SavedMealView> meals, List<FoodView> foods, boolean partial, String notice, List<Attribution> attributions) {}

    /** What the person can add with one tap, in the shape of the search: the last ones first, then the most used. */
    @Schema(name = "HealthRecentFoods")
    public record RecentFoodsView(List<SavedMealView> meals, List<FoodView> foods, List<Attribution> attributions) {}

    /**
     * A food of a meal: {@code quantity} portions or, with a null {@code portion}, {@code quantity} of {@code unit}.
     * {@code nutrition} is of the whole quantity and {@code baseNutrition} of {@code baseAmount}, as the food is now, to
     * calculate another one. {@code portions} are those that an edit can choose now: the one of the item may no longer be there.
     */
    @Schema(name = "HealthSavedMealItem")
    public record MealItemView(FoodSource source, Long foodId, String name, String brand, FoodUnit unit, BigDecimal quantity, String portion,
                               BigDecimal portionAmount, Nutrition nutrition, BigDecimal baseAmount, Nutrition baseNutrition,
                               List<FoodPortion> portions) {}

    /**
     * {@code nutrition} is the sum of the items. {@code missing} names the nutrients that some item does not tell, whose
     * sum is then lower than the real one. {@code version} goes to the If-Match of an edit, a photo change or a removal.
     */
    @Schema(name = "HealthSavedMeal")
    public record SavedMealView(Long id, long version, String name, MealPhotoLink photo, Nutrition nutrition, List<Nutrient> missing,
                                List<MealItemView> items, List<Attribution> attributions) {}

    /** A link that opens the photo without a session until it expires; read the meal again for a new one. */
    @Schema(name = "HealthMealPhoto")
    public record MealPhotoLink(String url, String contentType, Instant expiresAt) {}
}
