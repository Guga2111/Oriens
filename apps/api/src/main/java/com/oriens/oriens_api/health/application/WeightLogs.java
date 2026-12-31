package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.WeightLog;
import com.oriens.oriens_api.health.domain.WeightTrend;
import com.oriens.oriens_api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

/**
 * The weighings of an account, one per day. Every Health write first locks the account, so two weighings of the same day
 * at the same time become one row with the last value; the unique key on the day is the guarantee behind it.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class WeightLogs {
    /** Earlier days are typing mistakes, and one would seed the trend. */
    private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);
    private static final int DEFAULT_DAYS = 90;
    private static final int MAX_DAYS = 366;

    private final WeightLogRepository logs;
    private final UserRepository users;
    private final Clock clock;

    /** Without an end the period ends today; without a start it has 90 days. */
    @Transactional(readOnly = true)
    public WeightHistoryView history(Long owner, LocalDate startDate, LocalDate endDate) {
        LocalDate today = today(clock);
        LocalDate end = endDate == null ? today : endDate;
        if (end.isBefore(EARLIEST)) throw invalid("endDate", "Informe uma data a partir de 1900.");
        LocalDate start = startDate == null ? end.minusDays(DEFAULT_DAYS - 1) : startDate;
        if (start.isAfter(end)) throw invalid("startDate", "O início deve ser até o fim do período.");
        if (ChronoUnit.DAYS.between(start, end) >= MAX_DAYS) throw invalid("startDate", "Escolha um período de até " + MAX_DAYS + " dias.");

        List<WeightLog> all = logs.findByUserIdOrderByWeighedOn(owner);
        WeightTrend trend = new WeightTrend(all);
        List<WeightView> period = all.reversed().stream()
            .filter(log -> !log.getWeighedOn().isBefore(start) && !log.getWeighedOn().isAfter(end))
            .map(log -> WeightView.of(log, trend)).toList();
        return new WeightHistoryView(start, end, period, all.isEmpty() ? null : WeightView.of(all.getLast(), trend),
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
        lockWrites(owner);
        LocalDate today = today(clock);
        LocalDate day = weighedOn == null ? today : weighedOn;
        if (day.isAfter(today)) throw new WorkDomainException("DATE_IN_FUTURE", "weighedOn", "A data não pode ser futura.");
        if (day.isBefore(EARLIEST)) throw invalid("weighedOn", "Informe uma data a partir de 1900.");
        WeightLog log = logs.findByUserIdAndWeighedOn(owner, day)
            .orElseGet(() -> new WeightLog(owner, day, weightKg, note, clock.instant()));
        log.correct(weightKg, note == null ? log.getNote() : note);
        return saved(log);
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

    /** Makes the Health writes of the account wait for one another; the caller's transaction holds the lock. */
    public void lockWrites(Long owner) {
        if (users.lockWrites(owner).isEmpty())
            throw new WorkDomainException("UNAUTHENTICATED", null, "Entre novamente para continuar.");
    }

    static LocalDate today(Clock clock) {
        return LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
    }

    static void checkVersion(long current, long expected) {
        if (current != expected) throw new WorkDomainException("VERSION_CONFLICT", "version", "Os dados mudaram. Recarregue antes de salvar.");
    }

    private WeightView saved(WeightLog log) {
        logs.saveAndFlush(log);
        return WeightView.of(log, new WeightTrend(logs.findByUserIdOrderByWeighedOn(log.getUserId())));
    }

    private WeightLog locked(Long owner, Long id, long expectedVersion) {
        lockWrites(owner);
        WeightLog log = logs.findByIdAndUserId(id, owner)
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Pesagem não encontrada."));
        checkVersion(log.getVersion(), expectedVersion);
        return log;
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }
}
