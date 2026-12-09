package com.oriens.oriens_api.entertainment.application;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;

/**
 * Period of the Resumo on the product's today: the month or the year so far, or the whole history. The timeline has
 * one point per day of the month, per month of the year or per year of the history. The month and the year compare
 * with the same days of the previous month or year; the whole history has nothing to compare with.
 */
public enum SummaryPeriod {
    MONTH(ChronoUnit.DAYS), YEAR(ChronoUnit.MONTHS), ALL(ChronoUnit.YEARS);

    /** The history starts before any record: dates are product dates entered by people, from 1900 on. */
    static final LocalDate HISTORY_START = LocalDate.of(1900, 1, 1);

    /** A closed range of product dates. */
    public record Window(LocalDate from, LocalDate to) {
        boolean contains(LocalDate day) { return !day.isBefore(from) && !day.isAfter(to); }
    }

    final ChronoUnit step;

    SummaryPeriod(ChronoUnit step) { this.step = step; }

    public Window window(LocalDate today) {
        return switch (this) {
            case MONTH -> new Window(today.withDayOfMonth(1), today);
            case YEAR -> new Window(today.withDayOfYear(1), today);
            case ALL -> new Window(HISTORY_START, today);
        };
    }

    /** The same days one month or one year earlier; 31/03 compares with 1–28/02 (or 29). Null for the whole history. */
    public Window previous(LocalDate today) {
        return switch (this) {
            case MONTH -> {
                LocalDate end = today.minusMonths(1);
                yield new Window(end.withDayOfMonth(1), end);
            }
            case YEAR -> {
                LocalDate end = today.minusYears(1);
                yield new Window(end.withDayOfYear(1), end);
            }
            case ALL -> null;
        };
    }

    /** The timeline point a day falls in: the day itself, the first of its month or the first of its year. */
    LocalDate bucket(LocalDate day) {
        return switch (this) {
            case MONTH -> day;
            case YEAR -> day.withDayOfMonth(1);
            case ALL -> day.with(TemporalAdjusters.firstDayOfYear());
        };
    }
}
