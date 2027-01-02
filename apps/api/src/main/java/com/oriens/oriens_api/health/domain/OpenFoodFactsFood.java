package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * A product of Open Food Facts as a search last brought it, per 100 g or 100 ml. The table is a derived database under
 * the ODbL, so it holds nothing of another source: docs/guides/food-catalog.md. Only {@code FoodSnapshots} writes it.
 */
@Entity
@Immutable
@Table(name = "health_food_open_food_facts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OpenFoodFactsFood {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, length = 24) private String barcode;
    @Column(nullable = false, length = 200) private String name;
    @Column(length = 100) private String brand;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 2) private FoodUnit unit;
    @Embedded private Nutrition nutrition;
    private BigDecimal servingAmount;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
    @Column(nullable = false) private Instant fetchedAt;
}
