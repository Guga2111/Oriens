package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.health.application.ExerciseFilter;
import com.oriens.oriens_api.health.application.ExerciseFilter.MuscleRole;
import com.oriens.oriens_api.health.application.ExerciseLibrary;
import com.oriens.oriens_api.health.application.ExerciseNotes;
import com.oriens.oriens_api.health.application.ExerciseViews.CatalogExerciseView;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.MuscleGroup;
import com.oriens.oriens_api.health.web.WorkoutCommands.NoteInput;
import com.oriens.oriens_api.security.WorkOwner;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** The library: the shared catalogue, read only, together with the exercises of the account. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/exercises")
public class HealthExerciseController {
    private final ExerciseLibrary library;
    private final ExerciseNotes notes;
    private final WorkOwner owner;

    /**
     * Every word of {@code q} must be in the name, the other names, the main muscle or the equipment, in any case and
     * without accents. With {@code muscle}, the exercises that focus on it come before the ones it supports; {@code role}
     * keeps only one of the two.
     */
    @GetMapping
    public PageResponse<ExerciseSummary> list(Authentication auth,
                                              @RequestParam(required = false) String q,
                                              @RequestParam(required = false) MuscleGroup muscle,
                                              @RequestParam(required = false) MuscleRole role,
                                              @RequestParam(required = false) Equipment equipment,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "50") int size) {
        return library.page(owner.id(auth), new ExerciseFilter(q, muscle, role, equipment), page, size);
    }

    @GetMapping("/catalog/{exerciseId}")
    public CatalogExerciseView catalogExercise(@PathVariable Long exerciseId) {
        return library.catalogExercise(exerciseId);
    }

    /** The fixed note of the person on a catalogue exercise. The first one goes with the If-Match "0". */
    @PutMapping("/catalog/{exerciseId}/note")
    public ResponseEntity<NoteView> annotate(Authentication auth, @PathVariable Long exerciseId,
                                             @RequestHeader(value = "If-Match", required = false) String match,
                                             @Valid @RequestBody NoteInput input) {
        NoteView note = notes.annotate(owner.id(auth), exerciseId, WorkHttp.version(match), input.note());
        return WorkHttp.ok(note, note.version());
    }
}
