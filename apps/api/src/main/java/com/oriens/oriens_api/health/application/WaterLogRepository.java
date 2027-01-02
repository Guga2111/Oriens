package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.WaterLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a log of another account is simply absent. */
public interface WaterLogRepository extends JpaRepository<WaterLog, Long> {
    record DayTotal(LocalDate day, Long amountMl) {}

    List<WaterLog> findByUserIdAndDayOrderById(Long userId, LocalDate day);

    Optional<WaterLog> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    long countByUserIdAndDay(Long userId, LocalDate day);

    /** A day without water is absent. */
    @Query("""
        select new com.oriens.oriens_api.health.application.WaterLogRepository$DayTotal(w.day, sum(w.amountMl))
        from WaterLog w where w.userId = :owner and w.day between :start and :end group by w.day
        """)
    List<DayTotal> totals(@Param("owner") Long owner, @Param("start") LocalDate start, @Param("end") LocalDate end);
}
