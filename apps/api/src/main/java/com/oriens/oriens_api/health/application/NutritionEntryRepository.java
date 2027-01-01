package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.DietItem;
import com.oriens.oriens_api.health.domain.FoodRef;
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

    /** How often the person ate a food or a saved meal, with the last row about it. */
    record Used(FoodRef food, Long savedMealId, long last, long times) {
        Used(Long taco, Long packaged, Long custom, Long savedMealId, Long last, Long times) {
            this(savedMealId == null ? new FoodRef(taco, packaged, custom) : null, savedMealId, last, times);
        }
    }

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

    /** What can still be chosen again of the confirmed meals since a day, each once. */
    @Query("""
        select new com.oriens.oriens_api.health.application.NutritionEntryRepository$Used(e.item.food.tacoFoodId, e.item.food.openFoodFactsId,
            e.item.food.customFoodId, e.item.savedMealId, max(e.id), count(e))
        from NutritionEntry e join MealDay d on d.id = e.mealDayId
        where d.userId = :owner and d.day >= :since and d.status = EATEN
            and coalesce(e.item.food.tacoFoodId, e.item.food.openFoodFactsId, e.item.food.customFoodId, e.item.savedMealId) is not null
        group by e.item.food.tacoFoodId, e.item.food.openFoodFactsId, e.item.food.customFoodId, e.item.savedMealId
        """)
    List<Used> usedSince(@Param("owner") Long owner, @Param("since") LocalDate since);
}
