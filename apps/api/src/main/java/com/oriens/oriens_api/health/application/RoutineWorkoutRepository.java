package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.RoutineWorkout;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a workout of another account is simply absent. */
public interface RoutineWorkoutRepository extends JpaRepository<RoutineWorkout, Long> {
    List<RoutineWorkout> findByUserIdAndRoutineIdInOrderByPosition(Long userId, Collection<Long> routineIds);

    Optional<RoutineWorkout> findByIdAndUserId(Long id, Long userId);
}
