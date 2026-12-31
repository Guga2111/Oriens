package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.HealthProfile;
import com.oriens.oriens_api.health.domain.PhysicalProfile;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;

/** The first steps, the physical profile and the plan calculated from it. */
@Service
@Transactional
@RequiredArgsConstructor
public class HealthProfiles {
    private final HealthProfileRepository profiles;
    private final WeightLogs weights;
    private final DailyGoals goals;
    private final HealthWrites writes;
    private final Clock clock;

    @Transactional(readOnly = true)
    public HealthProfileView get(Long owner) {
        return profiles.findByUserId(owner).map(HealthProfileView::of).orElse(HealthProfileView.NOT_STARTED);
    }

    /**
     * Saves the whole profile and recalculates the plan. A given weight becomes today's weighing and the base of the
     * plan; without one, the base is the current trend, so an account without weighings must inform it. The goals stand
     * from today on, and the earlier days keep theirs.
     */
    public HealthProfileView save(Long owner, long expectedVersion, PhysicalProfile data, BigDecimal weightKg) {
        writes.lock(owner);
        HealthProfile profile = profiles.findByUserId(owner).orElse(null);
        HealthWrites.checkVersion(profile == null ? HealthProfileView.NOT_STARTED.version() : profile.getVersion(), expectedVersion);

        LocalDate today = WeightLogs.today(clock);
        BigDecimal base = weightKg != null ? weightKg : weights.currentTrend(owner)
            .orElseThrow(() -> new WorkDomainException("INVALID_REQUEST", "weightKg", "Informe o seu peso de hoje."));
        ProfileLimits.check(data, base, today);

        if (weightKg != null) weights.log(owner, weightKg, today, null);
        if (profile == null) profile = new HealthProfile(owner, clock.instant());
        goals.keepUnrecorded(profile);
        profile.complete(data, base, today);
        goals.record(owner, DailyGoals.plan(profile));
        return HealthProfileView.of(profiles.saveAndFlush(profile));
    }

    /** "Agora não": the invitation does not open by itself again. Repeating it, or a complete profile, changes nothing. */
    public HealthProfileView dismissInvite(Long owner) {
        writes.lock(owner);
        return HealthProfileView.of(profiles.findByUserId(owner)
            .orElseGet(() -> profiles.saveAndFlush(new HealthProfile(owner, clock.instant()))));
    }
}
