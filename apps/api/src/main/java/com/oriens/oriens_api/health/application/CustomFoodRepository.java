package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.CustomFood;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a food of another account is simply absent. */
public interface CustomFoodRepository extends JpaRepository<CustomFood, Long> {
    Optional<CustomFood> findByIdAndUserId(Long id, Long userId);

    List<CustomFood> findByUserIdAndIdIn(Long userId, Collection<Long> ids);

    Page<CustomFood> findByUserIdOrderBySearchTextAscIdAsc(Long userId, Pageable page);

    List<CustomFood> findByUserIdOrderByIdDesc(Long userId, Limit limit);

    boolean existsByIdAndUserId(Long id, Long userId);
}
