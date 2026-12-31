package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * A workout under way or done. A finished one has only sets that were done. The version covers the session and which
 * exercises it has; each set has its own.
 */
@Entity
@Table(name = "health_workout_session")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkoutSession {
    public static final String FREE_NAME = "Treino livre";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    /** Null in a free workout. The database clears it when the workout leaves its routine. */
    @Column(updatable = false) private Long routineWorkoutId;
    @Column(nullable = false, updatable = false, length = WorkoutRoutine.NAME_MAX) private String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 11) private SessionStatus status;
    @Column(nullable = false, updatable = false) private Instant startedAt;
    private Instant finishedAt;
    @Version private long version;

    /** Without a workout, it is a free one. */
    public WorkoutSession(Long userId, RoutineWorkout workout, Instant now) {
        this.userId = userId;
        this.routineWorkoutId = workout == null ? null : workout.getId();
        this.name = workout == null ? FREE_NAME : workout.getName();
        this.status = SessionStatus.IN_PROGRESS;
        this.startedAt = now;
    }

    public boolean isFinished() { return status == SessionStatus.FINISHED; }

    public void finish(Instant at) {
        status = SessionStatus.FINISHED;
        finishedAt = at;
    }
}
