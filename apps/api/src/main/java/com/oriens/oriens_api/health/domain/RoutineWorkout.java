package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/** One of the workouts of a routine. It keeps its id across edits, as the rotation follows the sessions made from it. */
@Entity
@Table(name = "health_routine_workout")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoutineWorkout {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Long routineId;
    @Column(nullable = false) private int position;
    @Column(nullable = false, length = WorkoutRoutine.NAME_MAX) private String name;
    /** ISO days, 1 for Monday; empty in a rotation. */
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<Integer> weekdays;

    public RoutineWorkout(Long userId, Long routineId, int position, String name, List<Integer> weekdays) {
        this.userId = userId;
        this.routineId = routineId;
        describe(position, name, weekdays);
    }

    public void describe(int position, String name, List<Integer> weekdays) {
        this.position = position;
        this.name = name;
        this.weekdays = weekdays;
    }
}
