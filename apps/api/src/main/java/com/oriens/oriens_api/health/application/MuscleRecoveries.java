package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.WorkoutViews.RecoveryView;
import com.oriens.oriens_api.health.domain.MuscleRecovery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Collections;

/** The recovery of every muscle now, calculated at each read. A workout under way already weighs. */
@Service
@RequiredArgsConstructor
public class MuscleRecoveries {
    private final WorkoutSetRepository sets;
    private final Clock clock;

    @Transactional(readOnly = true)
    public RecoveryView now(Long owner) {
        Instant now = clock.instant();
        var stimuli = sets.effectiveSince(owner, now.minus(MuscleRecovery.LONGEST_WINDOW)).stream()
            .flatMap(set -> Collections.nCopies(set.set().effectiveSets(), new MuscleRecovery.Stimulus(set.sessionId(), set.sessionName(),
                set.exercise().getPrimaryMuscle(), set.exercise().getSecondaryMuscles(), set.set().getCompletedAt())).stream()).toList();
        return new RecoveryView(now, MuscleRecovery.of(stimuli, now));
    }
}
