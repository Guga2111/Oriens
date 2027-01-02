package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** An item of a meal of a day, with the photo that its saved meal had. A change of the meal writes its rows again. */
@Entity
@Table(name = "health_nutrition_entry")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NutritionEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Long mealDayId;
    @Column(nullable = false, updatable = false) private int position;
    @Embedded private DietItem item;
    @Embedded
    @AttributeOverride(name = "id", column = @Column(name = "photo_id"))
    @AttributeOverride(name = "contentType", column = @Column(name = "photo_type", length = 10))
    private PrivatePhoto photo;

    public NutritionEntry(Long userId, Long mealDayId, int position, DietItem item, PrivatePhoto photo) {
        this.userId = userId;
        this.mealDayId = mealDayId;
        this.position = position;
        this.item = item;
        this.photo = photo;
    }
}
