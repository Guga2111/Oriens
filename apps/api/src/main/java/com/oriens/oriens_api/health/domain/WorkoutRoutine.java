package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** A plan with its workouts. The version also moves when only the workouts change. */
@Entity
@Table(name = "health_workout_routine")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkoutRoutine {
    public static final int NAME_MAX = 80;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, length = NAME_MAX) private String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private RoutineMode mode;
    /** The one that Health shows as the plan in use. Changed only by the repository, one row at a time. */
    @Column(nullable = false, updatable = false) private boolean active;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public WorkoutRoutine(Long userId, String name, RoutineMode mode, Instant now) {
        this.userId = userId;
        this.createdAt = now;
        describe(name, mode);
    }

    public void describe(String name, RoutineMode mode) {
        this.name = name;
        this.mode = mode;
    }
}
