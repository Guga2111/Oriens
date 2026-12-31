package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.DietViews.WaterLogView;
import com.oriens.oriens_api.health.application.DietViews.WaterView;
import com.oriens.oriens_api.health.domain.WaterLog;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

/** The water of each day. A log never changes, so removing one is how the person corrects it. */
@Service
@Transactional
@RequiredArgsConstructor
public class WaterLogs {
    private static final int MAX_PER_DAY = 100;

    private final WaterLogRepository logs;
    private final HealthWrites writes;
    private final Clock clock;

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return logs.existsByIdAndUserId(id, owner);
    }

    public WaterLogView add(Long owner, LocalDate day, int amountMl) {
        writes.lock(owner);
        DietDiary.checkRecordable(day, WeightLogs.today(clock));
        if (logs.countByUserIdAndDay(owner, day) >= MAX_PER_DAY)
            throw new WorkDomainException("WATER_LIMIT", null, "Este dia já tem " + MAX_PER_DAY + " registros de água.");
        return WaterLogView.of(logs.saveAndFlush(new WaterLog(owner, day, amountMl, clock.instant())));
    }

    public void delete(Long owner, Long id) {
        writes.lock(owner);
        logs.delete(logs.findByIdAndUserId(id, owner).orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Registro de água não encontrado.")));
        logs.flush();
    }

    WaterView of(Long owner, LocalDate day) {
        List<WaterLogView> found = logs.findByUserIdAndDayOrderById(owner, day).stream().map(WaterLogView::of).toList();
        return new WaterView(found.isEmpty() ? null : found.stream().mapToInt(WaterLogView::amountMl).sum(), found);
    }
}
