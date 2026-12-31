package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** A meal that the person eats often, with its foods and an optional private photo. The version also moves with the foods. */
@Entity
@Table(name = "health_saved_meal")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SavedMeal {
    public static final int NAME_MAX = 80;
    public static final int ITEMS_MAX = 40;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, length = NAME_MAX) private String name;
    @Embedded
    @AttributeOverride(name = "id", column = @Column(name = "photo_id"))
    @AttributeOverride(name = "contentType", column = @Column(name = "photo_type", length = 10))
    private PrivatePhoto photo;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public SavedMeal(Long userId, String name, Instant now) {
        this.userId = userId;
        this.createdAt = now;
        rename(name);
    }

    public void rename(String name) {
        this.name = name;
        this.searchText = FoodSearchText.of(name);
    }

    /** Puts a photo in the place of the current one, or takes it out with null. */
    public void place(PrivatePhoto photo) { this.photo = photo; }
}
