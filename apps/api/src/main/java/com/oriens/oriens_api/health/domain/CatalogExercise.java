package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/** An exercise of the shared catalogue: public data, no owner. Only the load at startup writes it. */
@Entity
@Immutable
@Table(name = "health_exercise_catalog")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CatalogExercise {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, length = 80) private String sourceId;
    @Column(nullable = false, length = 80) private String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private MuscleGroup primaryMuscle;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<MuscleGroup> secondaryMuscles;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private Equipment equipment;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<String> steps;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<String> tips;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
}
