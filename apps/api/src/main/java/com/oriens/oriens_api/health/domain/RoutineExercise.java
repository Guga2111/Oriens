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
    @Embedded private Progression progression;
    @Embedded private DropPlan dropSet;
    /** The number of its {@link Superset} in the workout. */
    private Integer superset;

    public RoutineExercise(Long userId, Long workoutId, int position, ExerciseRef exercise, ExercisePlan plan) {
        this.userId = userId;
        this.workoutId = workoutId;
        this.position = position;
        this.exercise = exercise;
        this.sets = plan.sets();
        this.repsMin = plan.repsMin();
        this.repsMax = plan.repsMax();
        this.progression = plan.progression();
        this.dropSet = plan.dropSet();
        this.superset = plan.superset();
    }
}
