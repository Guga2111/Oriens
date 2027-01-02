package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.MealPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MealPlanRepository extends JpaRepository<MealPlan, Long> {
    /** The plans in use, their revisions and the deleted ones. An account has a few, and one more for each day with an edit. */
    List<MealPlan> findByUserIdOrderById(Long userId);
}
