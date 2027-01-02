package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;

/** How much of a food a saved meal has. An edit writes the rows again. */
@Entity
@Immutable
@Table(name = "health_saved_meal_item")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SavedMealItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private Long mealId;
    @Column(nullable = false) private int position;
    @Embedded private FoodRef food;
    /** Portions or, without one, grams or millilitres. */
    @Column(nullable = false) private BigDecimal quantity;
    @Column(length = 60) private String portionName;
    private BigDecimal portionAmount;

    /** {@code portion} is null when the quantity is in the unit of the food. */
    public SavedMealItem(Long userId, Long mealId, int position, FoodRef food, BigDecimal quantity, FoodPortion portion) {
        this.userId = userId;
        this.mealId = mealId;
        this.position = position;
        this.food = food;
        this.quantity = quantity;
        this.portionName = portion == null ? null : portion.name();
        this.portionAmount = portion == null ? null : portion.amount();
    }

    /** How much in the unit of the food. */
    public BigDecimal amount() { return portionAmount == null ? quantity : quantity.multiply(portionAmount); }
}
