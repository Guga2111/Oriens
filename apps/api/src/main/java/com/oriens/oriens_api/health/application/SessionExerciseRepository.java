package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.SessionExercise;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SessionExerciseRepository extends JpaRepository<SessionExercise, Long> {
    List<SessionExercise> findByUserIdAndSessionIdInOrderByPosition(Long userId, Collection<Long> sessionIds);

    boolean existsByUserIdAndExerciseCustomExerciseId(Long userId, Long customExerciseId);
}
