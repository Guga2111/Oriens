package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.CustomExercise;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Every query of a request carries the owner: an exercise of another account is simply absent. */
public interface CustomExerciseRepository extends JpaRepository<CustomExercise, Long> {
    Optional<CustomExercise> findByIdAndUserId(Long id, Long userId);

    List<CustomExercise> findByUserIdAndIdIn(Long userId, Collection<Long> ids);

    boolean existsByIdAndUserId(Long id, Long userId);

    @Query("select e from CustomExercise e where e.userId = :owner and (e.startPhoto.id = :photo or e.endPhoto.id = :photo)")
    Optional<CustomExercise> findByOwnerAndPhoto(@Param("owner") Long owner, @Param("photo") UUID photo);

    /** For the cleanup of files only, which looks at every account: the exercises that still use any of these photos. */
    @Query("select e from CustomExercise e where e.startPhoto.id in :photos or e.endPhoto.id in :photos")
    List<CustomExercise> findAllUsing(@Param("photos") Collection<UUID> photos);
}
