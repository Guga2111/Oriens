package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.DietDiary;
import com.oriens.oriens_api.health.application.DietViews.DietDayView;
import com.oriens.oriens_api.health.application.DietViews.PendingMealsView;
import com.oriens.oriens_api.health.application.DietViews.WaterLogView;
import com.oriens.oriens_api.health.application.WaterLogs;
import com.oriens.oriens_api.health.domain.MealSlot;
import com.oriens.oriens_api.health.web.DietCommands.*;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.WorkCreationService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/**
 * The food and the water of each day. Every change answers the whole day, with the version of each meal: the If-Match of a
 * change in a meal is the version of that meal, and the one of a change of the plan is the version of the day.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/diet")
public class HealthDiaryController {
    private final DietDiary diary;
    private final WaterLogs water;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    @GetMapping("/days/{date}")
    public ResponseEntity<DietDayView> day(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return versioned(diary.day(owner.id(auth), date));
    }

    /** Another plan, or none, only for this day. The meals already answered stay as they are. */
    @PutMapping("/days/{date}/plan")
    public ResponseEntity<DietDayView> choosePlan(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                                  @RequestHeader(value = "If-Match", required = false) String match,
                                                  @Valid @RequestBody DayPlanInput input) {
        return versioned(diary.choosePlan(owner.id(auth), date, WorkHttp.version(match), input.planId()));
    }

    /** Can be repeated: the answer that the meal already has changes nothing. */
    @PutMapping("/days/{date}/meals/{meal}/status")
    public ResponseEntity<DietDayView> answer(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                              @PathVariable MealSlot meal, @RequestHeader(value = "If-Match", required = false) String match,
                                              @Valid @RequestBody MealStatusInput input) {
        return versioned(diary.answer(owner.id(auth), date, meal, WorkHttp.version(match), input.status()));
    }

    /** The whole meal, only in this day and never in the plan. */
    @PutMapping("/days/{date}/meals/{meal}")
    public ResponseEntity<DietDayView> adjust(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                              @PathVariable MealSlot meal, @RequestHeader(value = "If-Match", required = false) String match,
                                              @Valid @RequestBody DietMealInput input) {
        return versioned(diary.adjust(owner.id(auth), date, meal, WorkHttp.version(match), input.choices()));
    }

    /** One more food, saved meal or quick entry. In a meal that was empty or skipped, it is what the person ate. */
    @PostMapping("/days/{date}/meals/{meal}/items")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = DietDayView.class)))
    public ResponseEntity<Object> add(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                      @PathVariable MealSlot meal, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                      @Valid @RequestBody DietItemInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:diet:" + date + ":" + meal + ":item", key, input, () -> {
            DietDiary.Added added = diary.add(user, date, meal, input.choice());
            return new WorkCreationService.Created(added.day(), added.day().version(), added.mealDayId());
        }, id -> diary.hasMeal(user, id)));
    }

    /** The planned meals of the last 30 days whose time has passed without an answer. */
    @GetMapping("/pending-meals")
    public PendingMealsView pending(Authentication auth) {
        return diary.pending(owner.id(auth));
    }

    @PostMapping("/days/{date}/water")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = WaterLogView.class)))
    public ResponseEntity<Object> drink(Authentication auth, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                        @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                        @Valid @RequestBody WaterInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:water:" + date + ":create", key, input, () -> {
            WaterLogView added = water.add(user, date, input.amountMl());
            return new WorkCreationService.Created(added, 0, added.id());
        }, id -> water.exists(user, id)));
    }

    /** A log never changes after it is written, so there is no version to compare. */
    @DeleteMapping("/water/{waterId}")
    public ResponseEntity<Void> removeWater(Authentication auth, @PathVariable Long waterId) {
        water.delete(owner.id(auth), waterId);
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<DietDayView> versioned(DietDayView view) {
        return WorkHttp.ok(view, view.version());
    }
}
