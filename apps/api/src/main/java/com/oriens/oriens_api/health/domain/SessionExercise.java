package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/** An exercise of a session, with the name and the muscles it had when it entered: later edits do not change the past. */
@Entity
@Table(name = "health_session_exercise")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SessionExercise {
    /** What the exercise is at the moment it enters the session. */
    public record Snapshot(ExerciseRef exercise, String name, MuscleGroup primaryMuscle, List<MuscleGroup> secondaryMuscles, Equipment equipment) {}

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Long sessionId;
    @Column(nullable = false) private int position;
    @Embedded private ExerciseRef exercise;
    @Column(nullable = false, updatable = false, length = CustomExercise.NAME_MAX) private String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, updatable = false, length = 10) private MuscleGroup primaryMuscle;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false, updatable = false) private List<MuscleGroup> secondaryMuscles;
    @Enumerated(EnumType.STRING) @Column(nullable = false, updatable = false, length = 10) private Equipment equipment;
    /** What the routine asked for; null when the exercise entered during the workout. */
    @Column(updatable = false) private Integer repsMin;
    @Column(updatable = false) private Integer repsMax;

    public SessionExercise(Long userId, Long sessionId, int position, Snapshot snapshot, Integer repsMin, Integer repsMax) {
        this.userId = userId;
        this.sessionId = sessionId;
        this.position = position;
        this.exercise = snapshot.exercise();
        this.name = snapshot.name();
        this.primaryMuscle = snapshot.primaryMuscle();
        this.secondaryMuscles = snapshot.secondaryMuscles();
        this.equipment = snapshot.equipment();
        this.repsMin = repsMin;
        this.repsMax = repsMax;
    }

    public void moveTo(int position) { this.position = position; }
}
