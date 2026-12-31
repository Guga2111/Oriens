package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

/** What a workout asks for: the exercise, its sets and the range of repetitions. An edit writes the rows again. */
@Entity
@Immutable
@Table(name = "health_routine_exercise")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoutineExercise {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private Long workoutId;
    @Column(nullable = false) private int position;
    @Embedded private ExerciseRef exercise;
    @Column(nullable = false) private int sets;
    @Column(nullable = false) private int repsMin;
    @Column(nullable = false) private int repsMax;

    public RoutineExercise(Long userId, Long workoutId, int position, ExerciseRef exercise, int sets, int repsMin, int repsMax) {
        this.userId = userId;
        this.workoutId = workoutId;
        this.position = position;
        this.exercise = exercise;
        this.sets = sets;
        this.repsMin = repsMin;
        this.repsMax = repsMax;
    }
}
