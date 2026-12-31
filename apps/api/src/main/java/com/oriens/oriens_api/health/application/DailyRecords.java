package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietViews.Intake;
import com.oriens.oriens_api.health.application.OverviewViews.IntakeAverage;
import com.oriens.oriens_api.health.application.WorkoutSetRepository.SessionSet;
import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.health.domain.Nutrition.Nutrient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Stream;

import static com.oriens.oriens_api.configuration.ProductClockConfiguration.ZONE;
import static java.util.stream.Collectors.*;

/** What an account recorded in each day of a period, in one query for each kind of record. */
@Component
@RequiredArgsConstructor
class DailyRecords {
    private final NutritionEntryRepository entries;
    private final WaterLogRepository water;
    private final WeightLogRepository weights;
    private final WorkoutSetRepository sets;
    private final DailyGoals goals;

    /**
     * A day without a confirmed meal is not in {@code intake}, nor is one without water in {@code waterMl}. {@code sets} are
     * those of the workouts that began in the period, in their order, by the day in which each one began.
     */
    record Records(HealthPeriod period, Map<LocalDate, Intake> intake, Map<LocalDate, Integer> waterMl, DailyGoals.History goals,
                   List<WeightLog> weights, WeightTrend trend, Map<LocalDate, List<SessionSet>> sets) {
        Stream<LocalDate> days() { return period.start().datesUntil(period.end().plusDays(1)); }

        WeightView latestWeight() { return weights.isEmpty() ? null : WeightView.of(weights.getLast(), trend); }

        /** Today is not over, so it does not count. */
        IntakeAverage average(LocalDate today) {
            List<LocalDate> over = days().filter(day -> day.isBefore(today)).toList();
            List<Intake> logged = over.stream().map(intake::get).filter(Objects::nonNull).toList();
            if (logged.isEmpty()) return new IntakeAverage(over.size(), 0, null, List.of());
            Nutrition average = new Nutrition(average(logged, Nutrition::kcal), average(logged, Nutrition::proteinG), average(logged, Nutrition::carbsG),
                average(logged, Nutrition::fatG), average(logged, Nutrition::fiberG));
            return new IntakeAverage(over.size(), logged.size(), average,
                Stream.of(Nutrient.values()).filter(nutrient -> logged.stream().anyMatch(day -> day.missing().contains(nutrient))).toList());
        }

        private static BigDecimal average(List<Intake> logged, Function<Nutrition, BigDecimal> value) {
            List<BigDecimal> known = logged.stream().map(day -> value.apply(day.nutrition())).filter(Objects::nonNull).toList();
            if (known.isEmpty()) return null;
            return known.stream().reduce(BigDecimal.ZERO, BigDecimal::add).divide(new BigDecimal(known.size()), 1, RoundingMode.HALF_UP);
        }
    }

    Records find(Long owner, HealthPeriod period) {
        Map<LocalDate, Intake> intake = entries.eatenBetween(owner, period.start(), period.end()).stream()
            .collect(groupingBy(NutritionEntryRepository.Eaten::day, collectingAndThen(mapping(NutritionEntryRepository.Eaten::item, toList()), Intake::of)));
        Map<LocalDate, Integer> waterMl = water.totals(owner, period.start(), period.end()).stream()
            .collect(toMap(WaterLogRepository.DayTotal::day, total -> Math.toIntExact(total.amountMl())));
        List<WeightLog> logs = weights.findByUserIdOrderByWeighedOn(owner);
        Map<LocalDate, List<SessionSet>> setsOf = sets
            .ofSessionsBegun(owner, period.start().atStartOfDay(ZONE).toInstant(), period.end().plusDays(1).atStartOfDay(ZONE).toInstant()).stream()
            .collect(groupingBy(set -> set.session().getStartedAt().atZone(ZONE).toLocalDate(), TreeMap::new, toList()));
        return new Records(period, intake, waterMl, goals.of(owner), logs, new WeightTrend(logs), setsOf);
    }
}
