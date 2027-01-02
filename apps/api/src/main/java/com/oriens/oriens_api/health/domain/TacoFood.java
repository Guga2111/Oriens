package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/** A food of the TACO, per 100 g: public data, no owner. Only the load at startup writes it. */
@Entity
@Immutable
@Table(name = "health_food_catalog")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TacoFood {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private Integer sourceId;
    @Column(nullable = false, length = 120) private String name;
    @Column(nullable = false, length = 60) private String foodGroup;
    @Embedded private Nutrition nutrition;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<FoodPortion> portions;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
}
