package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.health.application.MuscleRecoveries;
import com.oriens.oriens_api.health.application.SessionEntries;
import com.oriens.oriens_api.health.application.WorkoutSessions;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.web.WorkoutCommands.*;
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

/** The live workout, its history and what it does to the muscles. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/workouts")
public class HealthSessionController {
    private final WorkoutSessions sessions;
    private final SessionEntries entries;
    private final MuscleRecoveries recoveries;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    @GetMapping("/recovery")
    public RecoveryView recovery(Authentication auth) {
        return recoveries.now(owner.id(auth));
    }

    /** The finished sessions, the latest first. */
    @GetMapping("/sessions")
    public PageResponse<SessionSummary> history(Authentication auth, @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return sessions.history(owner.id(auth), page, size);
    }

    /** With another session under way, answers 409 SESSION_IN_PROGRESS unless the request says that it replaces it. */
    @PostMapping("/sessions")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = SessionView.class)))
    public ResponseEntity<Object> start(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                        @Valid @RequestBody SessionInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:session:start", key, input,
            () -> created(sessions.start(user, input.workoutId(), input.replacesSessionId())), id -> sessions.exists(user, id)));
    }

    /** The session under way, to continue it on any device. */
    @GetMapping("/sessions/current")
    public CurrentSessionView current(Authentication auth) {
        return sessions.current(owner.id(auth));
    }

    @GetMapping("/sessions/{sessionId}")
    public ResponseEntity<SessionView> get(Authentication auth, @PathVariable Long sessionId) {
        return versioned(sessions.get(owner.id(auth), sessionId));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long sessionId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        sessions.delete(owner.id(auth), sessionId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /** Saves what was done and drops the rest. Without any set done, the session is discarded. */
    @PostMapping("/sessions/{sessionId}/finish")
    public SessionEnd finish(Authentication auth, @PathVariable Long sessionId,
                             @RequestHeader(value = "If-Match", required = false) String match) {
        return sessions.finish(owner.id(auth), sessionId, WorkHttp.version(match));
    }

    /** Adds exercises at the end, in the order they come, and answers the whole session. */
    @PostMapping("/sessions/{sessionId}/exercises")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = SessionView.class)))
    public ResponseEntity<Object> addExercises(Authentication auth, @PathVariable Long sessionId,
                                               @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                               @Valid @RequestBody SessionExercisesInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:session:" + sessionId + ":exercises", key, input,
            () -> created(entries.add(user, sessionId, input.refs())), id -> sessions.exists(user, id)));
    }

    /** Puts the exercises in this order and in these supersets, only in this session. Sending the same again changes nothing. */
    @PutMapping("/sessions/{sessionId}/exercises")
    public ResponseEntity<SessionView> arrangeExercises(Authentication auth, @PathVariable Long sessionId,
                                                        @RequestHeader(value = "If-Match", required = false) String match,
                                                        @Valid @RequestBody ArrangementInput input) {
        return versioned(entries.arrange(owner.id(auth), sessionId, WorkHttp.version(match), input.places()));
    }

    /** Puts another exercise in the place of this one. The sets already done stay with the one they were done in. */
    @PutMapping("/sessions/{sessionId}/exercises/{sessionExerciseId}")
    public ResponseEntity<SessionView> swapExercise(Authentication auth, @PathVariable Long sessionId, @PathVariable Long sessionExerciseId,
                                                    @RequestHeader(value = "If-Match", required = false) String match,
                                                    @Valid @RequestBody SwapInput input) {
        return versioned(entries.swap(owner.id(auth), sessionId, sessionExerciseId, WorkHttp.version(match), input.exercise().ref()));
    }

    @DeleteMapping("/sessions/{sessionId}/exercises/{sessionExerciseId}")
    public ResponseEntity<SessionView> removeExercise(Authentication auth, @PathVariable Long sessionId, @PathVariable Long sessionExerciseId,
                                                      @RequestHeader(value = "If-Match", required = false) String match) {
        return versioned(entries.remove(owner.id(auth), sessionId, sessionExerciseId, WorkHttp.version(match)));
    }

    @PostMapping("/sessions/{sessionId}/exercises/{sessionExerciseId}/sets")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = SetView.class)))
    public ResponseEntity<Object> addSet(Authentication auth, @PathVariable Long sessionId, @PathVariable Long sessionExerciseId,
                                         @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody SetInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:session-exercise:" + sessionExerciseId + ":set", key, input, () -> {
            SetView added = entries.addSet(user, sessionId, sessionExerciseId, input.data());
            return new WorkCreationService.Created(added, added.version(), added.id());
        }, id -> entries.hasSet(user, sessionId, id)));
    }

    /** Marks, unmarks or corrects a set. Sending the same content again changes nothing and never conflicts. */
    @PutMapping("/sessions/{sessionId}/sets/{setId}")
    public ResponseEntity<SetView> writeSet(Authentication auth, @PathVariable Long sessionId, @PathVariable Long setId,
                                            @RequestHeader(value = "If-Match", required = false) String match,
                                            @Valid @RequestBody SetInput input) {
        SetView view = entries.writeSet(owner.id(auth), sessionId, setId, WorkHttp.version(match), input.data());
        return WorkHttp.ok(view, view.version());
    }

    @DeleteMapping("/sessions/{sessionId}/sets/{setId}")
    public ResponseEntity<Void> removeSet(Authentication auth, @PathVariable Long sessionId, @PathVariable Long setId,
                                          @RequestHeader(value = "If-Match", required = false) String match) {
        entries.removeSet(owner.id(auth), sessionId, setId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    private static WorkCreationService.Created created(SessionView session) {
        return new WorkCreationService.Created(session, session.version(), session.id());
    }

    private static ResponseEntity<SessionView> versioned(SessionView view) {
        return WorkHttp.ok(view, view.version());
    }
}
