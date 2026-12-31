package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.CustomExercises;
import com.oriens.oriens_api.health.application.ExerciseViews.CustomExerciseView;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.domain.PhotoPosition;
import com.oriens.oriens_api.health.web.ExerciseCommands.ExerciseInput;
import com.oriens.oriens_api.health.web.WorkoutCommands.NoteInput;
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

/** The exercises an account creates. One of another account answers 404, and so do its photos. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/exercises/custom")
public class HealthCustomExerciseController {
    private final CustomExercises exercises;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** The photos come after, each in its own request. */
    @PostMapping
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = CustomExerciseView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody ExerciseInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:exercise:create", key, input, () -> {
            CustomExerciseView created = exercises.create(user, input.details());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> exercises.exists(user, id)));
    }

    @GetMapping("/{exerciseId}")
    public ResponseEntity<CustomExerciseView> get(Authentication auth, @PathVariable Long exerciseId) {
        return versioned(exercises.get(owner.id(auth), exerciseId));
    }

    @PutMapping("/{exerciseId}")
    public ResponseEntity<CustomExerciseView> edit(Authentication auth, @PathVariable Long exerciseId,
                                                   @RequestHeader(value = "If-Match", required = false) String match,
                                                   @Valid @RequestBody ExerciseInput input) {
        return versioned(exercises.edit(owner.id(auth), exerciseId, WorkHttp.version(match), input.details()));
    }

    @DeleteMapping("/{exerciseId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long exerciseId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        exercises.delete(owner.id(auth), exerciseId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /** The same note as in the exercise, alone: the live workout edits it without the rest. */
    @PutMapping("/{exerciseId}/note")
    public ResponseEntity<NoteView> annotate(Authentication auth, @PathVariable Long exerciseId,
                                             @RequestHeader(value = "If-Match", required = false) String match,
                                             @Valid @RequestBody NoteInput input) {
        NoteView note = exercises.annotate(owner.id(auth), exerciseId, WorkHttp.version(match), input.note());
        return WorkHttp.ok(note, note.version());
    }

    /** A JPG, PNG or WebP of up to 2 MB, in the place of the one that was there. */
    @PutMapping(value = "/{exerciseId}/photos/{position}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CustomExerciseView> putPhoto(Authentication auth, @PathVariable Long exerciseId, @PathVariable PhotoPosition position,
                                                       @RequestHeader(value = "If-Match", required = false) String match,
                                                       @RequestParam("file") MultipartFile file) {
        return versioned(exercises.putPhoto(owner.id(auth), exerciseId, WorkHttp.version(match), position, file));
    }

    @DeleteMapping("/{exerciseId}/photos/{position}")
    public ResponseEntity<CustomExerciseView> removePhoto(Authentication auth, @PathVariable Long exerciseId, @PathVariable PhotoPosition position,
                                                          @RequestHeader(value = "If-Match", required = false) String match) {
        return versioned(exercises.removePhoto(owner.id(auth), exerciseId, WorkHttp.version(match), position));
    }

    /** Public: the signature of the link stands for the session. */
    @GetMapping("/photos/content/{photoId}")
    public ResponseEntity<Resource> photo(@PathVariable UUID photoId, @RequestParam(required = false) Long owner,
                                          @RequestParam(required = false) Long expires, @RequestParam(required = false) String signature) {
        CustomExercises.Photo photo = exercises.photo(owner, photoId, expires, signature);
        return WorkHttp.privateFile(photo.file(), photo.contentType());
    }

    private static ResponseEntity<CustomExerciseView> versioned(CustomExerciseView view) {
        return WorkHttp.ok(view, view.version());
    }
}
