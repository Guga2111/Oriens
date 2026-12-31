package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.TacoFood;
import org.springframework.data.jpa.repository.JpaRepository;

/** The TACO has no owner: every account reads the same rows. */
public interface TacoFoodRepository extends JpaRepository<TacoFood, Long> {}
