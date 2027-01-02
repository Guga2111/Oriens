package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.FoodViews.FoodView;
import com.oriens.oriens_api.health.application.FoodViews.RecentFoodsView;
import com.oriens.oriens_api.health.application.NutritionEntryRepository.Used;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Stream;

import static java.util.stream.Collectors.toMap;

/**
 * What the person can add again without searching. It comes from the meals they marked as eaten in the last year and, so
 * the list is not empty at first, from the foods and meals they created. Nothing is kept about it.
 */
@Service
@RequiredArgsConstructor
public class RecentFoods {
    static final int FOODS = 20;
    static final int MEALS = 6;
    private static final int DAYS = 365;

    private final NutritionEntryRepository entries;
    private final CustomFoodRepository custom;
    private final SavedMealRepository saved;
    private final FoodLibrary library;
    private final SavedMeals meals;
    private final Clock clock;

    @Transactional(readOnly = true)
    public RecentFoodsView of(Long owner) {
        List<Used> used = entries.usedSince(owner, WeightLogs.today(clock).minusDays(DAYS));
        List<FoodRef> ownFoods = custom.findByUserIdOrderByIdDesc(owner, Limit.of(FOODS)).stream().map(food -> FoodRef.of(FoodSource.CUSTOM, food.getId())).toList();
        List<Long> ownMeals = saved.findByUserIdOrderByIdDesc(owner, Limit.of(MEALS)).stream().map(SavedMeal::getId).toList();

        List<FoodRef> foodRefs = pick(used, Used::food, ownFoods, FOODS);
        Map<FoodRef, FoodView> byRef = library.find(owner, foodRefs);
        List<FoodView> foods = foodRefs.stream().map(byRef::get).filter(Objects::nonNull).toList();

        List<Long> mealIds = pick(used, Used::savedMealId, ownMeals, MEALS);
        Map<Long, SavedMeal> byId = saved.findByUserIdAndIdIn(owner, mealIds).stream().collect(toMap(SavedMeal::getId, Function.identity()));
        return new RecentFoodsView(meals.views(owner, mealIds.stream().map(byId::get).filter(Objects::nonNull).toList()), foods,
            FoodAttributions.of(foods.stream().map(FoodView::source)));
    }

    /** Half of the places for the last ones, the others for the most used, and what is left for what the person created. */
    private static <T> List<T> pick(List<Used> used, Function<Used, T> origin, List<T> own, int places) {
        List<Used> mine = used.stream().filter(row -> origin.apply(row) != null).sorted(Comparator.comparingLong(Used::last).reversed()).toList();
        Stream<Used> often = mine.stream().skip(places / 2).sorted(Comparator.comparingLong(Used::times).reversed());
        return Stream.concat(Stream.concat(mine.stream().limit(places / 2), often).map(origin), own.stream()).distinct().limit(places).toList();
    }
}
