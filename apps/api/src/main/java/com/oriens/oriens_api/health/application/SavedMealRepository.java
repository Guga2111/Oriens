package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.SavedMeal;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a meal of another account is simply absent. */
public interface SavedMealRepository extends JpaRepository<SavedMeal, Long> {
    Optional<SavedMeal> findByIdAndUserId(Long id, Long userId);

    Page<SavedMeal> findByUserIdOrderBySearchTextAscIdAsc(Long userId, Pageable page);

    List<SavedMeal> findByUserIdAndIdIn(Long userId, Collection<Long> ids);

    List<SavedMeal> findByUserIdOrderByIdDesc(Long userId, Limit limit);

    boolean existsByIdAndUserId(Long id, Long userId);
}
