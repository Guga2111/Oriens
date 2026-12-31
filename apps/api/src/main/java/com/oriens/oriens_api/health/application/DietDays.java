package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.DietItems.Item;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

/**
 * The meals of each day of a period: what the person recorded and, where there is no answer yet, what the plan of the day
 * has. A fixed number of queries for any number of days, and nothing is written.
 */
@Component
@RequiredArgsConstructor
class DietDays {
    private final MealPlanRepository plans;
    private final MealPlanItemRepository planItems;
    private final MealDayRepository days;
    private final NutritionEntryRepository entries;
    private final DietItems dietItems;

    /** {@code row} is null while the person has not touched the meal. */
    record Meal(MealSlot slot, MealDay row, List<Item> items) {
        MealStatus status() { return row == null ? MealStatus.PENDING : row.getStatus(); }

        boolean adjusted() { return row != null && row.isAdjusted(); }

        /** 0 without a row, which starts at 1. */
        long version() { return row == null ? 0 : row.getVersion(); }
    }

    /** {@code usual} is the plan of the day of the week and {@code plan} the one that the day has; either may be null. */
    record Day(LocalDate date, MealPlan usual, MealPlan plan, boolean planChosen, List<Meal> meals) {
        Meal meal(MealSlot slot) { return meals.get(slot.ordinal()); }

        /** Moves with any of the meals: every change of the answer, the plan or the foods makes the version of the meal grow. */
        long version() { return meals.stream().mapToLong(Meal::version).sum(); }

        List<DietItem> eaten() {
            return meals.stream().filter(meal -> meal.status() == MealStatus.EATEN).flatMap(meal -> meal.items().stream()).map(Item::content).toList();
        }
    }

    Day find(Long owner, LocalDate day) {
        return find(owner, day, day).getFirst();
    }

    /** Every day of the period, in order. */
    List<Day> find(Long owner, LocalDate start, LocalDate end) {
        MealPlanCalendar calendar = new MealPlanCalendar(plans.findByUserIdOrderById(owner));
        Map<LocalDate, Map<MealSlot, MealDay>> rows = days.findByUserIdAndDayBetween(owner, start, end).stream()
            .collect(groupingBy(MealDay::getDay, toMap(MealDay::getMeal, row -> row)));
        List<Day> found = start.datesUntil(end.plusDays(1)).map(day -> outline(day, rows.getOrDefault(day, Map.of()), calendar)).toList();

        Map<Long, Map<MealSlot, List<Item>>> planned = planned(owner, found);
        Map<Long, List<Item>> recorded = recorded(owner, found);
        return found.stream().map(day -> new Day(day.date(), day.usual(), day.plan(), day.planChosen(), day.meals().stream()
            .map(meal -> new Meal(meal.slot(), meal.row(), detached(meal) ? recorded.getOrDefault(meal.row().getId(), List.of())
                : day.plan() == null ? List.of() : planned.getOrDefault(day.plan().getId(), Map.of()).getOrDefault(meal.slot(), List.of()))).toList())).toList();
    }

    private static Day outline(LocalDate day, Map<MealSlot, MealDay> rows, MealPlanCalendar calendar) {
        MealPlan usual = calendar.of(day);
        MealDay chosen = rows.values().stream().filter(MealDay::isPlanChosen).findFirst().orElse(null);
        MealPlan plan = usual;
        if (chosen != null) plan = chosen.getPlanId() == null ? null : calendar.chosen(chosen.getPlanId(), day);
        return new Day(day, usual, plan, chosen != null, Arrays.stream(MealSlot.values()).map(slot -> new Meal(slot, rows.get(slot), List.of())).toList());
    }

    private Map<Long, Map<MealSlot, List<Item>>> planned(Long owner, List<Day> found) {
        Set<Long> used = found.stream().filter(day -> day.plan() != null && day.meals().stream().anyMatch(meal -> !detached(meal)))
            .map(day -> day.plan().getId()).collect(toSet());
        return ofPlans(owner, used);
    }

    /** What the meals of each plan have, with the photo that the saved meals have now. */
    Map<Long, Map<MealSlot, List<Item>>> ofPlans(Long owner, Collection<Long> planRows) {
        if (planRows.isEmpty()) return Map.of();
        List<MealPlanItem> items = planItems.findByUserIdAndPlanIdInOrderByPosition(owner, planRows);
        Map<Long, PrivatePhoto> photos = dietItems.photos(owner, items.stream().map(row -> row.getItem().savedMealId()).filter(Objects::nonNull).collect(toSet()));
        return items.stream().collect(groupingBy(MealPlanItem::getPlanId, groupingBy(MealPlanItem::getMeal,
            mapping(row -> new Item(row.getId(), row.getItem(), photos.get(row.getItem().savedMealId())), toList()))));
    }

    private Map<Long, List<Item>> recorded(Long owner, List<Day> found) {
        List<Long> own = found.stream().flatMap(day -> day.meals().stream()).filter(DietDays::detached).map(meal -> meal.row().getId()).toList();
        if (own.isEmpty()) return Map.of();
        return entries.findByUserIdAndMealDayIdInOrderByPosition(owner, own).stream()
            .collect(groupingBy(NutritionEntry::getMealDayId, mapping(row -> new Item(row.getId(), row.getItem(), row.getPhoto()), toList())));
    }

    private static boolean detached(Meal meal) { return meal.row() != null && meal.row().isDetached(); }
}
