package com.oriens.oriens_api.health.domain;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/** Which plan, as it was then, each day has. */
public final class MealPlanCalendar {
    private final List<MealPlan> rows;

    /** @param rows the plans and revisions of one account that may be in force on the days to ask about */
    public MealPlanCalendar(List<MealPlan> rows) { this.rows = rows; }

    /** The plan of the day of the week; null when there was none. */
    public MealPlan of(LocalDate day) {
        return rows.stream().filter(row -> row.isInForceOn(day) && row.getWeekdays().contains(day.getDayOfWeek().getValue())).findFirst().orElse(null);
    }

    /**
     * The plan that the person chose only for that day. One that did not exist yet on the day comes as it first was. One
     * deleted since the choice, and so never in force on the day, gives way to the plan of the day of the week.
     */
    public MealPlan chosen(Long planId, LocalDate day) {
        List<MealPlan> own = rows.stream().filter(row -> row.planId().equals(planId)).sorted(Comparator.comparing(MealPlan::getValidFrom)).toList();
        return own.stream().filter(row -> row.isInForceOn(day)).findFirst()
            .or(() -> own.stream().findFirst().filter(first -> first.getValidFrom().isAfter(day)))
            .orElseGet(() -> of(day));
    }
}
