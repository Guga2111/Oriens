package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.WeightLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a weighing of another account is simply absent. */
public interface WeightLogRepository extends JpaRepository<WeightLog, Long> {
    /** All the weighings of the account in one query, as the trend of any day depends on every earlier one. */
    List<WeightLog> findByUserIdOrderByWeighedOn(Long userId);

    Optional<WeightLog> findByUserIdAndWeighedOn(Long userId, LocalDate weighedOn);

    Optional<WeightLog> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);
}
