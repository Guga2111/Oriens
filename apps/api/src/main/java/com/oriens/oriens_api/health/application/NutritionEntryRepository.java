package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.DietItem;
import com.oriens.oriens_api.health.domain.NutritionEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface NutritionEntryRepository extends JpaRepository<NutritionEntry, Long> {
    /** What was eaten on a day. */
    record Eaten(LocalDate day, DietItem item) {}

    List<NutritionEntry> findByUserIdAndMealDayIdInOrderByPosition(Long userId, Collection<Long> mealDayIds);

    @Modifying(flushAutomatically = true)
    @Query("delete from NutritionEntry e where e.userId = :owner and e.mealDayId = :meal")
    void deleteByMeal(@Param("owner") Long owner, @Param("meal") Long mealDayId);

    /** Only the confirmed meals of a period, which are the ones that count. */
    @Query("""
        select new com.oriens.oriens_api.health.application.NutritionEntryRepository$Eaten(d.day, e.item)
        from NutritionEntry e join MealDay d on d.id = e.mealDayId
        where d.userId = :owner and d.day between :start and :end and d.status = EATEN
        """)
    List<Eaten> eatenBetween(@Param("owner") Long owner, @Param("start") LocalDate start, @Param("end") LocalDate end);
}
