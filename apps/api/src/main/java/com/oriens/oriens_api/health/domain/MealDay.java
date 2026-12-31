package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * What the person said about one meal of one day. While {@code detached} is false the meal has no foods of its own: it
 * follows the plan of the day, as a meal without a row does.
 */
@Entity
@Table(name = "health_meal_day")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MealDay {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private LocalDate day;
    @Enumerated(EnumType.STRING) @Column(nullable = false, updatable = false, length = 9) private MealSlot meal;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7) private MealStatus status = MealStatus.PENDING;
    @Column(nullable = false) private boolean adjusted;
    @Column(nullable = false) private boolean detached;
    @Column(nullable = false) private boolean planChosen;
    private Long planId;
    /** Starts at 1: the API answers 0 while the meal has no row, so its first change also carries an If-Match. */
    @Version private long version = 1;

    public MealDay(Long userId, LocalDate day, MealSlot meal) {
        this.userId = userId;
        this.day = day;
        this.meal = meal;
    }

    /** Has its own foods from now on, which the caller writes. */
    public void detach() { detached = true; }

    /** An answered meal always has its own foods, which the caller writes if it had none. */
    public void answer(MealStatus status) {
        this.status = status;
        this.detached = true;
    }

    /** The person changed the foods, only in this day; the caller writes them. */
    public void adjust(MealStatus status) {
        answer(status);
        this.adjusted = true;
    }

    /** Forgets the answer and the foods, which the caller deletes, and goes back to the plan of the day. */
    public void follow() {
        status = MealStatus.PENDING;
        adjusted = false;
        detached = false;
    }

    /** The plan of this day alone; null for none. */
    public void choosePlan(Long planId) {
        this.planChosen = true;
        this.planId = planId;
    }

    /** Back to the plan of the day of the week. */
    public void followWeekday() {
        this.planChosen = false;
        this.planId = null;
    }
}
