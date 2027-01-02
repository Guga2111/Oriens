package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.OpenFoodFactsFood;
import org.springframework.data.jpa.repository.JpaRepository;

/** The snapshot has no owner and keeps nothing about who searched. */
public interface OpenFoodFactsFoodRepository extends JpaRepository<OpenFoodFactsFood, Long> {
    boolean existsByBarcode(String barcode);
}
