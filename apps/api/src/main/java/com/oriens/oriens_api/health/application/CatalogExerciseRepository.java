package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.CatalogExercise;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

/** The shared catalogue has no owner: every account reads the same rows. */
public interface CatalogExerciseRepository extends JpaRepository<CatalogExercise, Long> {
    List<CatalogExercise> findBySourceIdIn(Collection<String> sourceIds);
}
