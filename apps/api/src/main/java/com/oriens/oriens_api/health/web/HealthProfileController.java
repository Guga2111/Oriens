package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.health.application.HealthProfileView;
import com.oriens.oriens_api.health.application.HealthProfiles;
import com.oriens.oriens_api.health.domain.HealthPlan;
import com.oriens.oriens_api.health.web.HealthCommands.ProfileInput;
import com.oriens.oriens_api.security.WorkOwner;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** The account's own physical profile: the routes take no id, so there is no way to name another account's. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health/profile")
public class HealthProfileController {
    private final HealthProfiles profiles;
    private final WorkOwner owner;

    /** Always answers 200: the status tells a profile never started from one put off and from a complete one. */
    @GetMapping
    public ResponseEntity<HealthProfileView> get(Authentication auth) {
        return ok(profiles.get(owner.id(auth)));
    }

    /** Creates or replaces the profile; If-Match carries the version read, which is 0 before the first save. */
    @PutMapping
    public ResponseEntity<HealthProfileView> save(Authentication auth, @RequestHeader(value = "If-Match", required = false) String match,
                                                  @Valid @RequestBody ProfileInput input) {
        return ok(profiles.save(owner.id(auth), WorkHttp.version(match), input.physical(), input.weightKg()));
    }

    /** The plan that saving this profile now would give. It writes nothing, so it needs no version and can be repeated. */
    @PostMapping("/plan-preview")
    public HealthPlan preview(Authentication auth, @Valid @RequestBody ProfileInput input) {
        return profiles.preview(owner.id(auth), input.physical(), input.weightKg());
    }

    /** "Agora não". It never overwrites anything, so it needs no version and can be repeated. */
    @PutMapping("/invite-dismissal")
    public ResponseEntity<HealthProfileView> dismissInvite(Authentication auth) {
        return ok(profiles.dismissInvite(owner.id(auth)));
    }

    private static ResponseEntity<HealthProfileView> ok(HealthProfileView view) {
        return WorkHttp.ok(view, view.version());
    }
}
