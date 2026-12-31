package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.WorkoutRoutine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a routine of another account is simply absent. */
public interface RoutineRepository extends JpaRepository<WorkoutRoutine, Long> {
    List<WorkoutRoutine> findByUserIdOrderByIdDesc(Long userId);

    Optional<WorkoutRoutine> findByIdAndUserId(Long id, Long userId);

    Optional<WorkoutRoutine> findFirstByUserIdOrderByIdDesc(Long userId);

    Optional<WorkoutRoutine> findByUserIdAndActiveTrue(Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    long countByUserId(Long userId);

    /** Before {@link #activate}, as the database takes one active routine per account at any moment. */
    @Modifying(flushAutomatically = true)
    @Query("update WorkoutRoutine r set r.active = false where r.userId = :owner and r.active")
    void deactivate(@Param("owner") Long owner);

    @Modifying
    @Query("update WorkoutRoutine r set r.active = true where r.id = :id and r.userId = :owner")
    void activate(@Param("id") Long id, @Param("owner") Long owner);
}
