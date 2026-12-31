package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.RoutineExercise;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface RoutineExerciseRepository extends JpaRepository<RoutineExercise, Long> {
    List<RoutineExercise> findByUserIdAndWorkoutIdInOrderByPosition(Long userId, Collection<Long> workoutIds);

    @Modifying(flushAutomatically = true)
    @Query("delete from RoutineExercise e where e.userId = :owner and e.workoutId in :workouts")
    void deleteByWorkouts(@Param("owner") Long owner, @Param("workouts") Collection<Long> workoutIds);

    @Modifying(flushAutomatically = true)
    @Query("delete from RoutineExercise e where e.userId = :owner and e.exercise.customExerciseId = :exercise")
    void deleteByCustomExercise(@Param("owner") Long owner, @Param("exercise") Long customExerciseId);
}
