package com.oriens.oriens_api.health.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * The trend weight: a daily exponential smoothing of all the weighings. The first one is its own trend; each later one,
 * d days after the previous, moves it by 1 - 0.9^d of the difference. Between weighings the trend stays where it was.
 */
public final class WeightTrend {
    private static final BigDecimal DAILY_RETENTION = new BigDecimal("0.9");
    private static final MathContext PRECISION = MathContext.DECIMAL64;
    private static final int WEEK = 7;

    private final NavigableMap<LocalDate, BigDecimal> byDay = new TreeMap<>();

    /** @param oldestFirst every weighing of the account, one per day */
    public WeightTrend(List<WeightLog> oldestFirst) {
        LocalDate previous = null;
        BigDecimal trend = null;
        for (WeightLog log : oldestFirst) {
            trend = previous == null ? log.getWeightKg()
                : next(trend, log.getWeightKg(), Math.toIntExact(ChronoUnit.DAYS.between(previous, log.getWeighedOn())));
            previous = log.getWeighedOn();
            byDay.put(previous, trend);
        }
    }

    private static BigDecimal next(BigDecimal trend, BigDecimal weight, int days) {
        BigDecimal alpha = BigDecimal.ONE.subtract(DAILY_RETENTION.pow(days, PRECISION));
        return trend.add(alpha.multiply(weight.subtract(trend)), PRECISION);
    }

    /** The trend on a day, in kg with 2 decimals; empty before the first weighing. */
    public Optional<BigDecimal> on(LocalDate day) {
        return exact(day).map(WeightTrend::rounded);
    }

    /**
     * How much the trend moved since 7 days ago. Empty without at least 2 weighings from that day to today, and also when
     * the first weighing is more recent than that: there is no trend to compare with, and none is made up.
     */
    public Optional<BigDecimal> weeklyChange(LocalDate today) {
        LocalDate weekAgo = today.minusDays(WEEK);
        if (byDay.subMap(weekAgo, true, today, true).size() < 2) return Optional.empty();
        return exact(weekAgo).map(before -> rounded(exact(today).orElseThrow().subtract(before)));
    }

    private Optional<BigDecimal> exact(LocalDate day) {
        return Optional.ofNullable(byDay.floorEntry(day)).map(Map.Entry::getValue);
    }

    private static BigDecimal rounded(BigDecimal kg) {
        return kg.setScale(2, RoundingMode.HALF_UP);
    }
}
