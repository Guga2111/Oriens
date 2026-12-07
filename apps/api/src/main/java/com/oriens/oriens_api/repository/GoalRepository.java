package com.oriens.oriens_api.repository;

import com.oriens.oriens_api.entity.Goal;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GoalRepository extends JpaRepository<Goal, Long> {
    List<Goal> findByUserIdOrderByPositionAscIdAsc(Long userId);

    Optional<Goal> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from Goal g where g.id = :id and g.userId = :userId")
    Optional<Goal> lockOwned(@Param("id") Long id, @Param("userId") Long userId);

    @Query("select coalesce(max(g.position), -1) from Goal g where g.userId = :userId")
    int maxPosition(@Param("userId") Long userId);
}
