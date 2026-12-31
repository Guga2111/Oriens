package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.DietViews.MealPlanView;
import com.oriens.oriens_api.health.application.MealPlans;
import com.oriens.oriens_api.health.web.DietCommands.MealPlanInput;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.WorkCreationService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The fixed menus of an account. One of another account answers 404, and so does a food or a saved meal of another account. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/diet/plans")
public class HealthMealPlanController {
    private final MealPlans plans;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** In the order they were created. */
    @GetMapping
    public List<MealPlanView> list(Authentication auth) {
        return plans.list(owner.id(auth));
    }

    /** Takes its days of the week from the plans that had them, from today on. */
    @PostMapping
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = MealPlanView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody MealPlanInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:meal-plan:create", key, input, () -> {
            MealPlanView created = plans.create(user, input.draft());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> plans.exists(user, id)));
    }

    @GetMapping("/{planId}")
    public ResponseEntity<MealPlanView> get(Authentication auth, @PathVariable Long planId) {
        return versioned(plans.get(owner.id(auth), planId));
    }

    /** From today on, and today only in the meals without an answer or a change. */
    @PutMapping("/{planId}")
    public ResponseEntity<MealPlanView> edit(Authentication auth, @PathVariable Long planId,
                                             @RequestHeader(value = "If-Match", required = false) String match,
                                             @Valid @RequestBody MealPlanInput input) {
        return versioned(plans.edit(owner.id(auth), planId, WorkHttp.version(match), input.draft()));
    }

    /** The earlier days keep the plan they had. */
    @DeleteMapping("/{planId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long planId, @RequestHeader(value = "If-Match", required = false) String match) {
        plans.delete(owner.id(auth), planId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<MealPlanView> versioned(MealPlanView view) {
        return WorkHttp.ok(view, view.version());
    }
}
