package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.WeightLog;
import com.oriens.oriens_api.health.domain.WeightTrend;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * The weighings of an account, one per day. Every Health write first locks the account, so two weighings of the same day
 * at the same time become one row with the last value; the unique key on the day is the guarantee behind it.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class WeightLogs {
    private final WeightLogRepository logs;
    private final HealthWrites writes;
    private final Clock clock;

    /** Without an end the period ends today; without a start it has 90 days. */
    @Transactional(readOnly = true)
    public WeightHistoryView history(Long owner, LocalDate startDate, LocalDate endDate) {
        LocalDate today = today(clock);
        HealthPeriod asked = HealthPeriod.of(startDate, endDate, today);

        List<WeightLog> all = logs.findByUserIdOrderByWeighedOn(owner);
        WeightTrend trend = new WeightTrend(all);
        List<WeightView> period = all.reversed().stream()
            .filter(log -> asked.contains(log.getWeighedOn()))
            .map(log -> WeightView.of(log, trend)).toList();
        return new WeightHistoryView(asked.start(), asked.end(), period, all.isEmpty() ? null : WeightView.of(all.getLast(), trend),
            WeeklyPace.of(trend.weeklyChange(today)));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return logs.existsByIdAndUserId(id, owner);
    }

    @Transactional(readOnly = true)
    public Optional<BigDecimal> currentTrend(Long owner) {
        return new WeightTrend(logs.findByUserIdOrderByWeighedOn(owner)).on(today(clock));
    }

    /** Without a day, it is of today. A day that already has a weighing is corrected, and keeps its note when none comes. */
    public WeightView log(Long owner, BigDecimal weightKg, LocalDate weighedOn, String note) {
        writes.lock(owner);
        LocalDate day = weighingDay(weighedOn);
        WeightLog log = logs.findByUserIdAndWeighedOn(owner, day)
            .orElseGet(() -> new WeightLog(owner, day, weightKg, note, clock.instant()));
        log.correct(weightKg, note == null ? log.getNote() : note);
        return saved(log);
    }

    /** What {@link #log} would do to the trend, with the same refusals. Nothing is written. */
    @Transactional(readOnly = true)
    public WeightPreview preview(Long owner, BigDecimal weightKg, LocalDate weighedOn) {
        LocalDate day = weighingDay(weighedOn);
        List<WeightLog> all = logs.findByUserIdOrderByWeighedOn(owner);
        List<WeightLog> before = all.stream().filter(log -> log.getWeighedOn().isBefore(day)).toList();
        // The trend of a day depends only on it and on the earlier ones.
        List<WeightLog> after = Stream.concat(before.stream(), Stream.of(new WeightLog(owner, day, weightKg, null, clock.instant()))).toList();
        return new WeightPreview(day, new WeightTrend(after).on(day).orElseThrow(),
            before.isEmpty() ? null : WeightView.of(before.getLast(), new WeightTrend(before)));
    }

    /** Replaces the weight and the note; without a note, the weighing loses it. */
    public WeightView edit(Long owner, Long id, long expectedVersion, BigDecimal weightKg, String note) {
        WeightLog log = locked(owner, id, expectedVersion);
        log.correct(weightKg, note);
        return saved(log);
    }

    public void delete(Long owner, Long id, long expectedVersion) {
        logs.delete(locked(owner, id, expectedVersion));
        logs.flush();
    }

    static LocalDate today(Clock clock) {
        return LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
    }

    /** Without a day, it is of today. */
    private LocalDate weighingDay(LocalDate weighedOn) {
        LocalDate today = today(clock);
        LocalDate day = weighedOn == null ? today : weighedOn;
        if (day.isAfter(today)) throw new WorkDomainException("DATE_IN_FUTURE", "weighedOn", "A data não pode ser futura.");
        // It would seed the trend.
        if (day.isBefore(HealthPeriod.EARLIEST)) throw new WorkDomainException("INVALID_REQUEST", "weighedOn", "Informe uma data a partir de 1900.");
        return day;
    }

    private WeightView saved(WeightLog log) {
        logs.saveAndFlush(log);
        return WeightView.of(log, new WeightTrend(logs.findByUserIdOrderByWeighedOn(log.getUserId())));
    }

    private WeightLog locked(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        WeightLog log = logs.findByIdAndUserId(id, owner)
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Pesagem não encontrada."));
        HealthWrites.checkVersion(log.getVersion(), expectedVersion);
        return log;
    }
}
