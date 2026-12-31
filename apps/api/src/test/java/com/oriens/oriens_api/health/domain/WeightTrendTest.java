package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class WeightTrendTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    @Test
    void theFirstWeighingIsItsOwnTrend() {
        WeightTrend trend = trend(log(0, "80.8"));
        assertThat(trend.on(TODAY)).contains(new BigDecimal("80.80"));
        assertThat(trend.on(TODAY.minusDays(1))).as("nothing before it").isEmpty();
        assertThat(trend()).satisfies(none -> assertThat(none.on(TODAY)).isEmpty());
    }

    /** The example of the spec: 80,0 and, a day later, 80,8 give 80,08. */
    @Test
    void aDayLaterTheTrendMovesATenthOfTheDifference() {
        assertThat(trend(log(1, "80.0"), log(0, "80.8")).on(TODAY)).contains(new BigDecimal("80.08"));
    }

    /** 1 - 0,9^3 = 0,271 of 1 kg. */
    @Test
    void theWeightOfAWeighingGrowsWithTheDaysSinceThePreviousOne() {
        WeightTrend trend = trend(log(3, "80"), log(0, "81"));
        assertThat(trend.on(TODAY)).contains(new BigDecimal("80.27"));
        assertThat(trend.on(TODAY.minusDays(1))).as("between weighings the trend stays").contains(new BigDecimal("80.00"));
    }

    @Test
    void theRoundingOfOneDayDoesNotReachTheNext() {
        WeightLog[] logs = new WeightLog[41];
        for (int i = 0; i <= 40; i++) logs[i] = log(40 - i, i == 0 ? "80" : "80.04");
        // A tenth of 0.04 is 0.004, so a trend rounded at each step would never leave 80.00.
        assertThat(trend(logs).on(TODAY)).contains(new BigDecimal("80.04"));
    }

    @Test
    void anIntervalOfDecadesTakesTheNewWeight() {
        assertThat(trend(log(40_000, "60"), log(0, "80")).on(TODAY)).contains(new BigDecimal("80.00"));
    }

    @Test
    void theWeeklyChangeComparesTodayWithSevenDaysAgo() {
        // 7 days ago: 80. Yesterday: 80 - 2 x (1 - 0.9^6) = 79.0629. Today: 79.0629 - 1.0629 x 0.1 = 78.9566.
        assertThat(trend(log(7, "80"), log(1, "78"), log(0, "78")).weeklyChange(TODAY)).contains(new BigDecimal("-1.04"));
        // The trend of 7 days ago comes from an older weighing.
        assertThat(trend(log(20, "80"), log(2, "81"), log(0, "81")).weeklyChange(TODAY).orElseThrow()).isPositive();
        // It is about today even when the last weighing was days ago.
        assertThat(trend(log(7, "80"), log(5, "81")).weeklyChange(TODAY)).contains(new BigDecimal("0.19"));
    }

    @Test
    void theWeeklyChangeNeedsTwoWeighingsInTheWeekAndATrendToCompareWith() {
        assertThat(trend().weeklyChange(TODAY)).isEmpty();
        assertThat(trend(log(0, "80")).weeklyChange(TODAY)).isEmpty();
        assertThat(trend(log(20, "80"), log(0, "81")).weeklyChange(TODAY)).as("only one in the week").isEmpty();
        assertThat(trend(log(9, "80"), log(8, "81")).weeklyChange(TODAY)).as("none in the week").isEmpty();
        assertThat(trend(log(3, "80"), log(0, "81")).weeklyChange(TODAY)).as("no trend 7 days ago").isEmpty();
    }

    private static WeightTrend trend(WeightLog... oldestFirst) {
        return new WeightTrend(List.copyOf(Arrays.asList(oldestFirst)));
    }

    private static WeightLog log(int daysAgo, String kg) {
        return new WeightLog(1L, TODAY.minusDays(daysAgo), new BigDecimal(kg), null, Instant.EPOCH);
    }
}
