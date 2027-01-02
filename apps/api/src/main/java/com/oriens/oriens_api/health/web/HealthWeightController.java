package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.*;
import com.oriens.oriens_api.health.web.HealthCommands.WeightEdit;
import com.oriens.oriens_api.health.web.HealthCommands.WeightInput;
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

/** The account's weighings, one per day, with the trend weight and the weekly pace. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/weights")
public class HealthWeightController {
    private final WeightLogs weights;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** A period of up to 366 days, both ends included; by default the last 90. */
    @GetMapping
    public WeightHistoryView list(Authentication auth,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return weights.history(owner.id(auth), startDate, endDate);
    }

    /** Weighing again on a day that has a weighing corrects it, and answers with the same id. */
    @PostMapping
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = WeightView.class)))
    public ResponseEntity<Object> create(Authentication auth, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody WeightInput input) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "health:weight:create", key, input, () -> {
            WeightView created = weights.log(user, input.weightKg(), input.weighedOn(), input.note());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> weights.exists(user, id)));
    }

    /** The trend that saving this weighing now would give. It writes nothing; the note plays no part. */
    @PostMapping("/preview")
    public WeightPreview preview(Authentication auth, @Valid @RequestBody WeightInput input) {
        return weights.preview(owner.id(auth), input.weightKg(), input.weighedOn());
    }

    @PutMapping("/{weightId}")
    public ResponseEntity<WeightView> edit(Authentication auth, @PathVariable Long weightId,
                                           @RequestHeader(value = "If-Match", required = false) String match,
                                           @Valid @RequestBody WeightEdit input) {
        WeightView view = weights.edit(owner.id(auth), weightId, WorkHttp.version(match), input.weightKg(), input.note());
        return WorkHttp.ok(view, view.version());
    }

    @DeleteMapping("/{weightId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long weightId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        weights.delete(owner.id(auth), weightId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }
}
