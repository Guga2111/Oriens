package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.RoutineTemplates;
import com.oriens.oriens_api.health.application.WorkoutRoutines;
import com.oriens.oriens_api.health.application.WorkoutViews.RoutineView;
import com.oriens.oriens_api.health.application.WorkoutViews.TemplateView;
import com.oriens.oriens_api.health.web.WorkoutCommands.RoutineInput;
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

/** The workout routines of the account and the ones the app suggests. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/workouts")
public class HealthRoutineController {
    private final WorkoutRoutines routines;
    private final RoutineTemplates templates;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** The newest first, each with the last time of its workouts and exercises. */
    @GetMapping("/routines")
    public List<RoutineView> list(Authentication auth) {
        return routines.list(owner.id(auth));
    }

    /** The new routine becomes the active one. */
    @PostMapping("/routines")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = RoutineView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody RoutineInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:routine:create", key, input, () -> {
            RoutineView created = routines.create(user, input.draft());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> routines.exists(user, id)));
    }

    @GetMapping("/routines/{routineId}")
    public ResponseEntity<RoutineView> get(Authentication auth, @PathVariable Long routineId) {
        return versioned(routines.get(owner.id(auth), routineId));
    }

    @PutMapping("/routines/{routineId}")
    public ResponseEntity<RoutineView> edit(Authentication auth, @PathVariable Long routineId,
                                            @RequestHeader(value = "If-Match", required = false) String match,
                                            @Valid @RequestBody RoutineInput input) {
        return versioned(routines.edit(owner.id(auth), routineId, WorkHttp.version(match), input.draft()));
    }

    @DeleteMapping("/routines/{routineId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long routineId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        routines.delete(owner.id(auth), routineId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /** Can be repeated. Another routine leaves the place without a new version. */
    @PutMapping("/routines/{routineId}/activation")
    public ResponseEntity<RoutineView> activate(Authentication auth, @PathVariable Long routineId) {
        return versioned(routines.activate(owner.id(auth), routineId));
    }

    @GetMapping("/routine-templates")
    public List<TemplateView> suggestions() {
        return templates.list();
    }

    private static ResponseEntity<RoutineView> versioned(RoutineView view) {
        return WorkHttp.ok(view, view.version());
    }
}
