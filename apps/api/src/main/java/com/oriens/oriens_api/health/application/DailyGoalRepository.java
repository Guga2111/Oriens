package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.DailyGoal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DailyGoalRepository extends JpaRepository<DailyGoal, Long> {
    /** At most one for each day on which the person edited the profile. */
    List<DailyGoal> findByUserIdOrderByStartsOn(Long userId);
}
