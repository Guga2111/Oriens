package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.MealDay;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface MealDayRepository extends JpaRepository<MealDay, Long> {
    List<MealDay> findByUserIdAndDayBetween(Long userId, LocalDate start, LocalDate end);

    boolean existsByIdAndUserId(Long id, Long userId);
}
