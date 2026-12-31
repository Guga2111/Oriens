package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** One account's answer to the first steps: put off while it has no physical data, complete with all of it. */
@Entity
@Table(name = "health_profile")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class HealthProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Instant inviteSeenAt;
    @Enumerated(EnumType.STRING) @Column(length = 6) private Sex sex;
    private LocalDate birthDate;
    private Integer heightCm;
    @Enumerated(EnumType.STRING) @Column(length = 9) private ActivityLevel activityLevel;
    @Enumerated(EnumType.STRING) @Column(length = 8) private WeightGoal goal;
    @Column(precision = 5, scale = 2) private BigDecimal targetWeightKg;
    @Column(precision = 3, scale = 2) private BigDecimal weeklyPaceKg;
    private Integer manualKcal;
    @Column(precision = 5, scale = 2) private BigDecimal planWeightKg;
    private LocalDate plannedOn;
    /** Starts at 1: the API answers 0 while the account has no row, so the first save also carries an If-Match. */
    @Version private long version = 1;

    public HealthProfile(Long userId, Instant inviteSeenAt) {
        this.userId = userId;
        this.inviteSeenAt = inviteSeenAt;
    }

    /** Replaces the physical data and fixes what the plan is calculated from until the next edit. */
    public void complete(PhysicalProfile data, BigDecimal planWeightKg, LocalDate plannedOn) {
        this.sex = data.sex();
        this.birthDate = data.birthDate();
        this.heightCm = data.heightCm();
        this.activityLevel = data.activityLevel();
        this.goal = data.goal();
        this.targetWeightKg = data.targetWeightKg();
        this.weeklyPaceKg = data.weeklyPaceKg();
        this.manualKcal = data.manualKcal();
        this.planWeightKg = planWeightKg;
        this.plannedOn = plannedOn;
    }

    public boolean isComplete() { return sex != null; }

    /** Only for a complete profile. */
    public PhysicalProfile physical() {
        return new PhysicalProfile(sex, birthDate, heightCm, activityLevel, goal, targetWeightKg, weeklyPaceKg, manualKcal);
    }
}
