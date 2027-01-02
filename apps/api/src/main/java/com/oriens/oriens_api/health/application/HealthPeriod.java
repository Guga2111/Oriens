package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** A period that a person asks for, with both ends included and within the limits of every Health history. */
record HealthPeriod(LocalDate start, LocalDate end) {
    /** Earlier days are typing mistakes. */
    static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);
    private static final int DEFAULT_DAYS = 90;
    private static final int MAX_DAYS = 366;

    /** Without an end it ends today; without a start it has 90 days. */
    static HealthPeriod of(LocalDate startDate, LocalDate endDate, LocalDate today) {
        LocalDate end = endDate == null ? today : endDate;
        if (end.isBefore(EARLIEST)) throw invalid("endDate", "Informe uma data a partir de 1900.");
        LocalDate start = startDate == null ? end.minusDays(DEFAULT_DAYS - 1) : startDate;
        if (start.isAfter(end)) throw invalid("startDate", "O início deve ser até o fim do período.");
        if (ChronoUnit.DAYS.between(start, end) >= MAX_DAYS) throw invalid("startDate", "Escolha um período de até " + MAX_DAYS + " dias.");
        return new HealthPeriod(start, end);
    }

    boolean contains(LocalDate day) { return !day.isBefore(start) && !day.isAfter(end); }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }
}
