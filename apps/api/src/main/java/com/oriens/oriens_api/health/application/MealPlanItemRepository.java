package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.MealPlanItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface MealPlanItemRepository extends JpaRepository<MealPlanItem, Long> {
    List<MealPlanItem> findByUserIdAndPlanIdInOrderByPosition(Long userId, Collection<Long> planIds);

    @Modifying(flushAutomatically = true)
    @Query("delete from MealPlanItem i where i.userId = :owner and i.planId = :plan")
    void deleteByPlan(@Param("owner") Long owner, @Param("plan") Long planId);
}
