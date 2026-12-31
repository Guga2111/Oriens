package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.ExerciseNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ExerciseNoteRepository extends JpaRepository<ExerciseNote, Long> {
    Optional<ExerciseNote> findByUserIdAndCatalogExerciseId(Long userId, Long catalogExerciseId);

    List<ExerciseNote> findByUserIdAndCatalogExerciseIdIn(Long userId, Collection<Long> catalogExerciseIds);
}
