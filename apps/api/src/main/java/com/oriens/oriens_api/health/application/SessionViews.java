package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

/** Puts together what the session routes answer, in a fixed number of queries for any number of exercises and sets. */
@Component
@RequiredArgsConstructor
class SessionViews {
    private final SessionExerciseRepository exercises;
    private final WorkoutSetRepository sets;
    private final RoutineWorkoutRepository workouts;
    private final ExerciseLibrary library;
    private final ExerciseNotes notes;
    private final ExerciseHistory history;

    SessionView session(WorkoutSession session) {
        Long owner = session.getUserId();
        List<SessionExercise> own = exercises.findByUserIdAndSessionIdInOrderByPosition(owner, List.of(session.getId()));
        Map<Long, List<WorkoutSet>> setsOf = setsOf(owner, own);
        Set<ExerciseRef> refs = refs(own);
        Map<ExerciseRef, ExerciseSummary> current = library.find(owner, refs);
        Map<ExerciseRef, NoteView> notesOf = notes.of(owner, refs);
        Map<ExerciseRef, LastSession> last = history.last(owner, refs, session.getId());
        PersonalRecords records = history.records(owner, refs);

        // The previous version of the API moves exercises without knowing their supersets.
        List<Integer> supersets = Superset.renumbered(own.stream().map(SessionExercise::getSuperset).toList());
        List<SessionExerciseView> views = IntStream.range(0, own.size()).mapToObj(i -> {
            SessionExercise e = own.get(i);
            return new SessionExerciseView(e.getId(), summary(e, current.get(e.getExercise())), e.getRepsMin(), e.getRepsMax(), ProgressionView.of(e.getProgression()),
                supersets.get(i), notesOf.get(e.getExercise()), last.get(e.getExercise()), records.before(session.getId(), e.getExercise()),
                suggestion(e, last.get(e.getExercise())), setsOf.getOrDefault(e.getId(), List.of()).stream().map(set -> SetView.of(set, records)).toList());
        }).toList();
        return new SessionView(session.getId(), session.getVersion(), routineOf(session), session.getRoutineWorkoutId(), session.getName(),
            session.getStatus(), session.getStartedAt(), session.getFinishedAt(),
            SessionTotals.of(setsOf.values().stream().flatMap(List::stream).toList()), views);
    }

    /** From what was done before the session, so it stays the same during the workout. */
    private static LoadSuggestion suggestion(SessionExercise e, LastSession last) {
        if (e.getProgression() == null) return null;
        return LoadSuggestion.of(e.getProgression(), e.getPlannedSets(), e.getRepsMin(), e.getRepsMax(), last == null ? List.of()
            : last.sets().stream().map(set -> new LoadSuggestion.Done(set.type(), set.weightKg(), set.reps(), set.rir())).toList());
    }

    SetView set(WorkoutSet set, SessionExercise exercise) {
        return SetView.of(set, history.records(set.getUserId(), List.of(exercise.getExercise())));
    }

    List<SessionSummary> summaries(Long owner, List<WorkoutSession> sessions) {
        List<SessionExercise> all = exercises.findByUserIdAndSessionIdInOrderByPosition(owner, sessions.stream().map(WorkoutSession::getId).toList());
        Map<Long, List<SessionExercise>> exercisesOf = all.stream().collect(groupingBy(SessionExercise::getSessionId));
        Map<Long, List<WorkoutSet>> setsOf = setsOf(owner, all);
        PersonalRecords records = history.records(owner, refs(all));
        return sessions.stream().map(session -> {
            List<SessionExercise> own = exercisesOf.getOrDefault(session.getId(), List.of());
            return new SessionSummary(session.getId(), session.getVersion(), session.getName(), session.getStartedAt(), session.getFinishedAt(),
                SessionTotals.of(own.stream().flatMap(e -> setsOf.getOrDefault(e.getId(), List.of()).stream()).toList()),
                own.stream().flatMap(e -> beaten(e, setsOf.getOrDefault(e.getId(), List.of()), records)).toList());
        }).toList();
    }

    /** The first set of an exercise beat nothing, so it is not in the list. */
    static Stream<RecordView> beaten(SessionExercise exercise, List<WorkoutSet> sets, PersonalRecords records) {
        return sets.stream().filter(set -> records.of(set.getId()) != null && records.of(set.getId()).type() != SetRecord.Type.FIRST)
            .map(set -> new RecordView(exercise.getName(), set.getWeightKg(), set.getReps(), OneRepMax.of(set.getWeightKg(), set.getReps()), records.of(set.getId())));
    }

    /** The words of the past with the image of today, which a deleted exercise no longer has. */
    static ExerciseSummary summary(SessionExercise e, ExerciseSummary current) {
        return new ExerciseSummary(e.getExercise().source(), e.getExercise().id(), e.getName(), e.getPrimaryMuscle(), e.getSecondaryMuscles(),
            e.getEquipment(), current == null ? null : current.thumbnailUrl());
    }

    private Long routineOf(WorkoutSession session) {
        if (session.getRoutineWorkoutId() == null) return null;
        return workouts.findByIdAndUserId(session.getRoutineWorkoutId(), session.getUserId()).map(RoutineWorkout::getRoutineId).orElse(null);
    }

    private Map<Long, List<WorkoutSet>> setsOf(Long owner, List<SessionExercise> exercises) {
        return sets.findByUserIdAndSessionExerciseIdInOrderByPosition(owner, exercises.stream().map(SessionExercise::getId).toList()).stream()
            .collect(groupingBy(WorkoutSet::getSessionExerciseId));
    }

    private static Set<ExerciseRef> refs(List<SessionExercise> exercises) {
        return exercises.stream().map(SessionExercise::getExercise).collect(toSet());
    }
}
