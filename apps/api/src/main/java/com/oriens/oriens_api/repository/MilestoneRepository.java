package com.oriens.oriens_api.repository;

import com.oriens.oriens_api.entity.Milestone;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MilestoneRepository extends JpaRepository<Milestone, Long> {
    List<Milestone> findByUserIdOrderByPositionAscIdAsc(Long userId);

    List<Milestone> findByGoalIdAndUserIdOrderByPositionAscIdAsc(Long goalId, Long userId);

    Optional<Milestone> findByIdAndUserId(Long id, Long userId);

    Optional<Milestone> findByIdAndGoalIdAndUserId(Long id, Long goalId, Long userId);

    boolean existsByIdAndGoalIdAndUserId(Long id, Long goalId, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Milestone m where m.id = :id and m.goalId = :goalId and m.userId = :userId")
    Optional<Milestone> lockOwned(@Param("id") Long id, @Param("goalId") Long goalId, @Param("userId") Long userId);

    @Query("select coalesce(max(m.position), -1) from Milestone m where m.goalId = :goalId and m.userId = :userId")
    int maxPosition(@Param("goalId") Long goalId, @Param("userId") Long userId);
}
