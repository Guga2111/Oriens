package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** A food created by one account. It is always counted in portions, as the person describes one: "1 unidade (120 g)". */
@Entity
@Table(name = "health_food_custom")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomFood {
    public static final int NAME_MAX = 80;
    public static final int PORTION_MAX = 60;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, length = NAME_MAX) private String name;
    @Column(nullable = false, length = PORTION_MAX) private String portion;
    @Embedded private Nutrition nutrition;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public CustomFood(Long userId, String name, String portion, Nutrition nutrition, Instant now) {
        this.userId = userId;
        this.createdAt = now;
        describe(name, portion, nutrition);
    }

    public void describe(String name, String portion, Nutrition nutrition) {
        this.name = name;
        this.portion = portion;
        this.nutrition = nutrition;
        this.searchText = FoodSearchText.of(name);
    }
}
