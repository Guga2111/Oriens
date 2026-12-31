package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/** One set of an exercise in a session, planned until it is done. What it is worth is calculated, never stored. */
@Entity
@Table(name = "health_workout_set")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkoutSet {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Long sessionExerciseId;
    @Column(nullable = false, updatable = false) private int position;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 7) private SetType type;
    @Column(precision = 5, scale = 2) private BigDecimal weightKg;
    private Integer reps;
    private Integer rir;
    /** When it was marked as done; correcting its values later keeps the moment. */
    private Instant completedAt;
    @Version private long version;

    public WorkoutSet(Long userId, Long sessionExerciseId, int position, SetData data, Instant now) {
        this.userId = userId;
        this.sessionExerciseId = sessionExerciseId;
        this.position = position;
        write(data, now);
    }

    public void write(SetData data, Instant now) {
        type = data.type();
        weightKg = data.weightKg();
        reps = data.reps();
        rir = data.rir();
        if (!data.done()) completedAt = null;
        else if (completedAt == null) completedAt = now;
    }

    public boolean isDone() { return completedAt != null; }

    public boolean countsAsEffective() { return isDone() && type.isEffective(); }

    /** Whether writing the data would change nothing, as when a request is sent again. */
    public boolean has(SetData data) {
        return type == data.type() && isDone() == data.done() && Objects.equals(reps, data.reps()) && Objects.equals(rir, data.rir())
            && (weightKg == null ? data.weightKg() == null : data.weightKg() != null && weightKg.compareTo(data.weightKg()) == 0);
    }
}
