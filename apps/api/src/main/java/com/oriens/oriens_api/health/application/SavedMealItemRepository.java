package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.SavedMealItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface SavedMealItemRepository extends JpaRepository<SavedMealItem, Long> {
    List<SavedMealItem> findByUserIdAndMealIdInOrderByPosition(Long userId, Collection<Long> mealIds);

    @Modifying(flushAutomatically = true)
    @Query("delete from SavedMealItem i where i.userId = :owner and i.mealId = :meal")
    void deleteByMeal(@Param("owner") Long owner, @Param("meal") Long mealId);

    @Query("""
        select m.name from SavedMeal m where m.userId = :owner
            and exists (select 1 from SavedMealItem i where i.mealId = m.id and i.food.customFoodId = :food)
        order by m.searchText, m.id
        """)
    List<String> mealsWithCustomFood(@Param("owner") Long owner, @Param("food") Long customFoodId);
}
