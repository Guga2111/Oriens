package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.WorkoutViews.LastSession;
import com.oriens.oriens_api.health.application.WorkoutViews.LastSet;
import com.oriens.oriens_api.health.domain.ExerciseRef;
import com.oriens.oriens_api.health.domain.PersonalRecords;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;

import static java.util.stream.Collectors.*;

/** What an account already did in some exercises, always in one query for all of them. */
@Component
@RequiredArgsConstructor
class ExerciseHistory {
    /** Any session: none has this id. */
    static final long NOW = Long.MAX_VALUE;

    private final WorkoutSetRepository sets;

    /** The last finished session of each exercise before the given one. An exercise never done is absent. */
    Map<ExerciseRef, LastSession> last(Long owner, Collection<ExerciseRef> exercises, long beforeSession) {
        return sets.lastOf(owner, beforeSession, catalog(exercises), custom(exercises)).stream()
            .collect(groupingBy(set -> new ExerciseRef(set.catalogExerciseId(), set.customExerciseId()), collectingAndThen(toList(),
                done -> new LastSession(done.getFirst().sessionId(), done.getFirst().startedAt(),
                    done.stream().map(set -> new LastSet(set.type(), set.weightKg(), set.reps(), set.rir(), set.drops())).toList()))));
    }

    PersonalRecords records(Long owner, Collection<ExerciseRef> exercises) {
        return new PersonalRecords(sets.doneOf(owner, catalog(exercises), custom(exercises)).stream()
            .map(set -> new PersonalRecords.Effort(set.setId(), set.sessionId(),
                new ExerciseRef(set.catalogExerciseId(), set.customExerciseId()), set.weightKg(), set.reps())).toList());
    }

    private static Set<Long> catalog(Collection<ExerciseRef> exercises) {
        return exercises.stream().map(ExerciseRef::catalogExerciseId).filter(Objects::nonNull).collect(toSet());
    }

    private static Set<Long> custom(Collection<ExerciseRef> exercises) {
        return exercises.stream().map(ExerciseRef::customExerciseId).filter(Objects::nonNull).collect(toSet());
    }
}
