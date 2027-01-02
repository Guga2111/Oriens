package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Stream;

/**
 * A food, a saved meal or a quick entry as it was when it entered a plan or a day: later changes in the origin do not
 * reach it. {@code base} is what 100 g, 100 ml or one portion has and {@code nutrition} is what the quantity has, so a
 * new quantity never starts from a rounded value. {@code food} and {@code savedMealId} only serve to choose it again, and
 * are null in a quick entry and once the person deletes the origin.
 */
@Embeddable
public record DietItem(
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 15) DietSource source,
    @Embedded FoodRef food,
    Long savedMealId,
    @Column(nullable = false, length = 200) String name,
    @Column(length = 100) String brand,
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7) FoodUnit unit,
    @Column(nullable = false) BigDecimal quantity,
    @Column(length = 60) String portionName,
    BigDecimal portionAmount,
    @Embedded Nutrition nutrition,
    @Embedded
    @AttributeOverride(name = "kcal", column = @Column(name = "base_kcal", nullable = false))
    @AttributeOverride(name = "proteinG", column = @Column(name = "base_protein_g"))
    @AttributeOverride(name = "carbsG", column = @Column(name = "base_carbs_g"))
    @AttributeOverride(name = "fatG", column = @Column(name = "base_fat_g"))
    @AttributeOverride(name = "fiberG", column = @Column(name = "base_fiber_g"))
    Nutrition base,
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) List<Nutrient> missing,
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) List<FoodSource> credits
) {
    public static final String QUICK_NAME = "Lançamento rápido";
    private static final String MEAL_PORTION = "1 refeição";
    private static final BigDecimal MAX_VALUE = new BigDecimal("99999.9");

    /** {@code portion} is null when the quantity is in the unit of the food. */
    public static DietItem ofFood(FoodRef food, String name, String brand, FoodUnit unit, Nutrition base, FoodPortion portion, BigDecimal quantity) {
        List<FoodSource> credits = food.source() == FoodSource.CUSTOM ? List.of() : List.of(food.source());
        return of(DietSource.valueOf(food.source().name()), food, null, name, brand, unit, portion == null ? null : portion.name(),
            portion == null ? null : portion.amount(), base, Nutrition.missing(List.of(base)), credits, quantity);
    }

    /** The whole meal is one item, with the sum of its foods. */
    public static DietItem ofMeal(Long mealId, String name, Nutrition sum, List<Nutrient> missing, List<FoodSource> credits, BigDecimal quantity) {
        return of(DietSource.SAVED_MEAL, null, mealId, name, null, FoodUnit.PORTION, MEAL_PORTION, BigDecimal.ONE, sum, missing, credits, quantity);
    }

    public static DietItem quick(String name, Nutrition values) {
        return of(DietSource.QUICK, null, null, name == null ? QUICK_NAME : name, null, FoodUnit.PORTION, null, null, values,
            Nutrition.missing(List.of(values)), List.of(), BigDecimal.ONE);
    }

    /** The same item in another quantity, always from what it recorded. */
    public DietItem withQuantity(BigDecimal quantity) {
        return of(source, food, savedMealId, name, brand, unit, portionName, portionAmount, base, missing, credits, quantity);
    }

    private static DietItem of(DietSource source, FoodRef food, Long savedMealId, String name, String brand, FoodUnit unit, String portionName,
                               BigDecimal portionAmount, Nutrition base, List<Nutrient> missing, List<FoodSource> credits, BigDecimal quantity) {
        BigDecimal amount = portionAmount == null ? quantity : quantity.multiply(portionAmount);
        // With the scales of the database, so an answer is the same before and after it is written.
        return new DietItem(source, food, savedMealId, name, brand, unit, quantity.setScale(2, RoundingMode.HALF_UP), portionName,
            portionAmount == null ? null : portionAmount.setScale(2, RoundingMode.HALF_UP), base.of(amount, unit.getBase()),
            base.of(BigDecimal.ONE, BigDecimal.ONE), missing, credits);
    }

    /** The id of the food or of the saved meal, within its source. */
    public Long originId() { return food == null ? savedMealId : food.id(); }

    /** Whether every value is one that a person could eat and the database can keep. */
    public boolean isWithinLimits() {
        return Stream.of(nutrition, base).flatMap(n -> Stream.of(n.kcal(), n.proteinG(), n.carbsG(), n.fatG(), n.fiberG()))
            .allMatch(value -> value == null || value.compareTo(MAX_VALUE) <= 0);
    }
}
