package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.HealthPlan;
import com.oriens.oriens_api.health.domain.HealthProfile;
import com.oriens.oriens_api.health.domain.PhysicalProfile;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The first steps and what came out of them. {@code profile} and {@code plan} only come with COMPLETE. {@code version}
 * goes to the If-Match of a save, including the first one: it is 0 while NOT_STARTED.
 */
@Schema(name = "HealthProfile")
public record HealthProfileView(HealthProfileStatus status, long version, PhysicalProfile profile, HealthPlan plan) {
    static final HealthProfileView NOT_STARTED = new HealthProfileView(HealthProfileStatus.NOT_STARTED, 0, null, null);

    static HealthProfileView of(HealthProfile saved) {
        if (!saved.isComplete()) return new HealthProfileView(HealthProfileStatus.DISMISSED, saved.getVersion(), null, null);
        PhysicalProfile physical = saved.physical();
        return new HealthProfileView(HealthProfileStatus.COMPLETE, saved.getVersion(), physical,
            HealthPlan.of(physical, saved.getPlanWeightKg(), saved.getPlannedOn()));
    }
}
