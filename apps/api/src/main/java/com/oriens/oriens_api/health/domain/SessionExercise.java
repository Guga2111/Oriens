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
    /** What the routine asked for; all null when the exercise entered during the workout. */
    @Column(updatable = false) private Integer plannedSets;
    @Column(updatable = false) private Integer repsMin;
    @Column(updatable = false) private Integer repsMax;
    /** Null also when the routine asked for none. */
    @Embedded private Progression progression;
    /** The number of its {@link Superset} in this session, which may no longer be the one of the routine. */
    private Integer superset;

    /** {@code plan} is null when the exercise was chosen during the workout. */
    public SessionExercise(Long userId, Long sessionId, int position, Snapshot snapshot, RoutineExercise plan, Integer superset) {
        this.userId = userId;
        this.sessionId = sessionId;
        this.position = position;
        this.exercise = snapshot.exercise();
        this.name = snapshot.name();
        this.primaryMuscle = snapshot.primaryMuscle();
        this.secondaryMuscles = snapshot.secondaryMuscles();
        this.equipment = snapshot.equipment();
        this.superset = superset;
        if (plan == null) return;
        this.plannedSets = plan.getSets();
        this.repsMin = plan.getRepsMin();
        this.repsMax = plan.getRepsMax();
        this.progression = plan.getProgression();
    }

    public void moveTo(int position) { this.position = position; }

    public void joinSuperset(Integer number) { this.superset = number; }

    /** Numbers the supersets again after the exercises of a session, given in their order, changed. */
    public static void regroup(List<SessionExercise> exercises) {
        List<Integer> numbers = Superset.renumbered(exercises.stream().map(SessionExercise::getSuperset).toList());
        for (int i = 0; i < numbers.size(); i++) exercises.get(i).joinSuperset(numbers.get(i));
    }
}
