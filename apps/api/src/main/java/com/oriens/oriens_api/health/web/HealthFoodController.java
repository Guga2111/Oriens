package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.health.application.CustomFoods;
import com.oriens.oriens_api.health.application.FoodSearch;
import com.oriens.oriens_api.health.application.FoodViews.CustomFoodView;
import com.oriens.oriens_api.health.application.FoodViews.FoodSearchView;
import com.oriens.oriens_api.health.application.FoodViews.RecentFoodsView;
import com.oriens.oriens_api.health.application.RecentFoods;
import com.oriens.oriens_api.health.web.FoodCommands.CustomFoodInput;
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

/** The search over every source and the foods that an account creates. One of another account answers 404. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/foods")
public class HealthFoodController {
    private final FoodSearch search;
    private final RecentFoods recent;
    private final CustomFoods foods;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /**
     * Meals and foods with every word of {@code q}, in any case and without accents, or the product of a barcode. It waits
     * up to two seconds for Open Food Facts, which allows few searches a minute: while the person types, ask with
     * {@code external=false}, which answers only with what Oriens has.
     */
    @GetMapping
    public FoodSearchView search(Authentication auth, @RequestParam String q, @RequestParam(defaultValue = "true") boolean external) {
        return search.search(owner.id(auth), q, external);
    }

    /** What the person ate last and eats most, and then their newest foods and meals, to choose before typing anything. */
    @GetMapping("/recent")
    public RecentFoodsView recent(Authentication auth) {
        return recent.of(owner.id(auth));
    }

    @GetMapping("/custom")
    public PageResponse<CustomFoodView> list(Authentication auth, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        return foods.page(owner.id(auth), page, size);
    }

    @PostMapping("/custom")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = CustomFoodView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody CustomFoodInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:food:create", key, input, () -> {
            CustomFoodView created = foods.create(user, input.name(), input.portion(), input.nutrition().nutrition());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> foods.exists(user, id)));
    }

    @GetMapping("/custom/{foodId}")
    public ResponseEntity<CustomFoodView> get(Authentication auth, @PathVariable Long foodId) {
        return versioned(foods.get(owner.id(auth), foodId));
    }

    @PutMapping("/custom/{foodId}")
    public ResponseEntity<CustomFoodView> edit(Authentication auth, @PathVariable Long foodId,
                                               @RequestHeader(value = "If-Match", required = false) String match,
                                               @Valid @RequestBody CustomFoodInput input) {
        return versioned(foods.edit(owner.id(auth), foodId, WorkHttp.version(match), input.name(), input.portion(), input.nutrition().nutrition()));
    }

    /** Answers 422 FOOD_IN_USE while a saved meal has the food. */
    @DeleteMapping("/custom/{foodId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long foodId, @RequestHeader(value = "If-Match", required = false) String match) {
        foods.delete(owner.id(auth), foodId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<CustomFoodView> versioned(CustomFoodView view) {
        return WorkHttp.ok(view, view.version());
    }
}
