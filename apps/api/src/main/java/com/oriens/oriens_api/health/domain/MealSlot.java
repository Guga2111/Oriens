package com.oriens.oriens_api.health.domain;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/** The meals of a day, in their order. After {@code endsAt}, in America/Recife, a planned meal without an answer is overdue. */
@Getter
@RequiredArgsConstructor
public enum MealSlot {
    BREAKFAST(LocalTime.of(9, 0)), LUNCH(LocalTime.of(14, 0)), SNACK(LocalTime.of(17, 30)), DINNER(LocalTime.of(21, 30)), SUPPER(LocalTime.of(23, 59));

    private final LocalTime endsAt;

    public boolean isOverIn(LocalDate day, LocalDateTime now) { return now.isAfter(day.atTime(endsAt)); }
}
