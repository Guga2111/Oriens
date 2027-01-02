package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * A fixed menu and the days of the week it is for. A change is valid from its day on: how the plan was until the day
 * before stays in a row of its own, a revision, that no longer changes. A deleted plan only ends, for the same reason.
 */
@Entity
@Table(name = "health_meal_plan")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MealPlan {
    public static final int NAME_MAX = 80;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    /** The plan that a revision was; null in the plan itself. */
    @Column(updatable = false) private Long revisionOf;
    @Column(nullable = false, length = NAME_MAX) private String name;
    /** ISO days, 1 for Monday. */
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<Integer> weekdays;
    @Column(nullable = false) private LocalDate validFrom;
    /** The last day in force; null while the plan is in use. */
    private LocalDate validUntil;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public MealPlan(Long userId, String name, List<Integer> weekdays, LocalDate today, Instant now) {
        this.userId = userId;
        this.createdAt = now;
        change(name, weekdays, today);
    }

    /** How the plan was until the day before {@code today}; to save before the change. */
    public MealPlan revisionUntil(LocalDate today) {
        MealPlan revision = new MealPlan(userId, name, weekdays, validFrom, createdAt);
        revision.revisionOf = id;
        revision.validUntil = today.minusDays(1);
        return revision;
    }

    public void change(String name, List<Integer> weekdays, LocalDate today) {
        this.name = name;
        this.weekdays = weekdays;
        this.validFrom = today;
    }

    /** Takes the plan out of use from {@code today} on. */
    public void end(LocalDate today) { validUntil = today.minusDays(1); }

    public boolean isInUse() { return validUntil == null; }

    public boolean isInForceOn(LocalDate day) { return !day.isBefore(validFrom) && (validUntil == null || !day.isAfter(validUntil)); }

    /** The id that the API knows, the same in the plan and in its revisions. */
    public Long planId() { return revisionOf == null ? id : revisionOf; }
}
