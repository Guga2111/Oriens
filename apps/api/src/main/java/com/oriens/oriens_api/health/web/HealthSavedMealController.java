package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.health.application.FoodViews.SavedMealView;
import com.oriens.oriens_api.health.application.SavedMeals;
import com.oriens.oriens_api.health.web.FoodCommands.SavedMealInput;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.WorkCreationService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

/** The meals an account saves. One of another account answers 404, and so do its photo and a food of another account. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/meals")
public class HealthSavedMealController {
    private final SavedMeals meals;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    @GetMapping
    public PageResponse<SavedMealView> list(Authentication auth, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        return meals.page(owner.id(auth), page, size);
    }

    /** The photo comes after, in its own request. */
    @PostMapping
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = SavedMealView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody SavedMealInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:meal:create", key, input, () -> {
            SavedMealView created = meals.create(user, input.draft());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> meals.exists(user, id)));
    }

    @GetMapping("/{mealId}")
    public ResponseEntity<SavedMealView> get(Authentication auth, @PathVariable Long mealId) {
        return versioned(meals.get(owner.id(auth), mealId));
    }

    @PutMapping("/{mealId}")
    public ResponseEntity<SavedMealView> edit(Authentication auth, @PathVariable Long mealId,
                                              @RequestHeader(value = "If-Match", required = false) String match,
                                              @Valid @RequestBody SavedMealInput input) {
        return versioned(meals.edit(owner.id(auth), mealId, WorkHttp.version(match), input.draft()));
    }

    @DeleteMapping("/{mealId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long mealId, @RequestHeader(value = "If-Match", required = false) String match) {
        meals.delete(owner.id(auth), mealId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /** A JPG, PNG or WebP of up to 2 MB, in the place of the one that was there. */
    @PutMapping(value = "/{mealId}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SavedMealView> putPhoto(Authentication auth, @PathVariable Long mealId,
                                                  @RequestHeader(value = "If-Match", required = false) String match,
                                                  @RequestParam("file") MultipartFile file) {
        return versioned(meals.putPhoto(owner.id(auth), mealId, WorkHttp.version(match), file));
    }

    @DeleteMapping("/{mealId}/photo")
    public ResponseEntity<SavedMealView> removePhoto(Authentication auth, @PathVariable Long mealId,
                                                     @RequestHeader(value = "If-Match", required = false) String match) {
        return versioned(meals.removePhoto(owner.id(auth), mealId, WorkHttp.version(match)));
    }

    /** Public: the signature of the link stands for the session. */
    @GetMapping("/photos/content/{photoId}")
    public ResponseEntity<Resource> photo(@PathVariable UUID photoId, @RequestParam(required = false) Long owner,
                                          @RequestParam(required = false) Long expires, @RequestParam(required = false) String signature) {
        SavedMeals.Photo photo = meals.photo(owner, photoId, expires, signature);
        return WorkHttp.privateFile(photo.file(), photo.contentType());
    }

    private static ResponseEntity<SavedMealView> versioned(SavedMealView view) {
        return WorkHttp.ok(view, view.version());
    }
}
