package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.application.WorkoutSessionRepository.LastOfWorkout;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.domain.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.*;
import java.util.stream.IntStream;

import static java.util.function.Function.identity;
import static java.util.stream.Collectors.*;

/**
 * The routines of an account, one of them active. A session copies what it needs, so changing or deleting a routine
 * never touches the history.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class WorkoutRoutines {
    public static final int MAX_PER_ACCOUNT = 20;

    private final RoutineRepository routines;
    private final RoutineWorkoutRepository workouts;
    private final RoutineExerciseRepository exercises;
    private final WorkoutSessionRepository sessions;
    private final ExerciseLibrary library;
    private final ExerciseNotes notes;
    private final ExerciseHistory history;
    private final HealthWrites writes;
    private final EntityManager em;
    private final Clock clock;

    /** The newest first. */
    @Transactional(readOnly = true)
    public List<RoutineView> list(Long owner) {
        return views(owner, routines.findByUserIdOrderByIdDesc(owner));
    }

    /** The routine in use, if there is one. */
    @Transactional(readOnly = true)
    public Optional<RoutineView> active(Long owner) {
        return routines.findByUserIdAndActiveTrue(owner).map(this::view);
    }

    @Transactional(readOnly = true)
    public RoutineView get(Long owner, Long id) {
        return view(owned(owner, id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return routines.existsByIdAndUserId(id, owner);
    }

    /** The new routine becomes the active one. */
    public RoutineView create(Long owner, RoutineDraft draft) {
        writes.lock(owner);
        if (routines.countByUserId(owner) >= MAX_PER_ACCOUNT)
            throw new WorkDomainException("ROUTINE_LIMIT", null, "Você já tem " + MAX_PER_ACCOUNT + " fichas. Exclua uma para criar outra.");
        check(owner, draft);
        WorkoutRoutine routine = routines.saveAndFlush(new WorkoutRoutine(owner, draft.name(), draft.mode(), clock.instant()));
        write(routine, draft);
        em.flush();
        makeActive(routine);
        return view(routine);
    }

    /** Replaces the whole routine. A workout that comes with its id stays; one that does not come is removed. */
    public RoutineView edit(Long owner, Long id, long expectedVersion, RoutineDraft draft) {
        WorkoutRoutine routine = locked(owner, id, expectedVersion);
        check(owner, draft);
        write(routine, draft);
        routine.describe(draft.name(), draft.mode());
        em.lock(routine, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
        return view(routine);
    }

    /** Without the active one, the newest of the others takes its place. */
    public void delete(Long owner, Long id, long expectedVersion) {
        WorkoutRoutine routine = locked(owner, id, expectedVersion);
        routines.delete(routine);
        routines.flush();
        if (routine.isActive()) routines.findFirstByUserIdOrderByIdDesc(owner).ifPresent(this::makeActive);
    }

    /** Only chooses which one is in use: no content changes, so neither does any version. */
    public RoutineView activate(Long owner, Long id) {
        writes.lock(owner);
        WorkoutRoutine routine = owned(owner, id);
        makeActive(routine);
        return view(routine);
    }

    private void makeActive(WorkoutRoutine routine) {
        routines.deactivate(routine.getUserId());
        routines.activate(routine.getId(), routine.getUserId());
        em.refresh(routine);
    }

    private void check(Long owner, RoutineDraft draft) {
        for (RoutineDraft.Workout workout : draft.workouts()) {
            if (draft.mode() == RoutineMode.FIXED_DAYS && workout.weekdays().isEmpty())
                throw invalid("workouts", "Escolha pelo menos um dia para cada treino.");
            if (draft.mode() == RoutineMode.SEQUENTIAL && !workout.weekdays().isEmpty())
                throw invalid("workouts", "Uma ficha em rotação não tem dias da semana.");
            if (workout.exercises().stream().map(RoutineDraft.Exercise::exercise).distinct().count() < workout.exercises().size())
                throw invalid("workouts", "Um exercício só pode aparecer uma vez em cada treino.");
            if (workout.exercises().stream().anyMatch(exercise -> exercise.plan().repsMin() > exercise.plan().repsMax()))
                throw invalid("workouts", "O mínimo de repetições deve ser até o máximo.");
            if (!Superset.areValid(workout.exercises().stream().map(exercise -> exercise.plan().superset()).toList()))
                throw invalid("workouts", Superset.RULE);
        }
        library.require(owner, draft.workouts().stream().flatMap(workout -> workout.exercises().stream()).map(RoutineDraft.Exercise::exercise).toList());
    }

    private void write(WorkoutRoutine routine, RoutineDraft draft) {
        Long owner = routine.getUserId();
        Map<Long, RoutineWorkout> current = workouts.findByUserIdAndRoutineIdInOrderByPosition(owner, List.of(routine.getId())).stream()
            .collect(toMap(RoutineWorkout::getId, identity()));
        exercises.deleteByWorkouts(owner, current.keySet());
        List<RoutineExercise> planned = new ArrayList<>();
        for (int i = 0; i < draft.workouts().size(); i++) {
            RoutineDraft.Workout input = draft.workouts().get(i);
            Long workoutId = place(routine, i, input, current).getId();
            for (int j = 0; j < input.exercises().size(); j++) {
                RoutineDraft.Exercise e = input.exercises().get(j);
                planned.add(new RoutineExercise(owner, workoutId, j, e.exercise(), e.plan()));
            }
        }
        workouts.deleteAll(current.values());
        exercises.saveAll(planned);
    }

    /** Takes the workout out of the current ones, so what is left there is what the person removed. */
    private RoutineWorkout place(WorkoutRoutine routine, int position, RoutineDraft.Workout input, Map<Long, RoutineWorkout> current) {
        if (input.id() == null)
            return workouts.save(new RoutineWorkout(routine.getUserId(), routine.getId(), position, input.name(), input.weekdays()));
        RoutineWorkout workout = current.remove(input.id());
        if (workout == null) throw missingWorkout();
        workout.describe(position, input.name(), input.weekdays());
        return workout;
    }

    private WorkoutRoutine locked(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        WorkoutRoutine routine = owned(owner, id);
        HealthWrites.checkVersion(routine.getVersion(), expectedVersion);
        return routine;
    }

    private WorkoutRoutine owned(Long owner, Long id) {
        return routines.findByIdAndUserId(id, owner)
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "Ficha não encontrada."));
    }

    static WorkDomainException missingWorkout() {
        return new WorkDomainException("NOT_FOUND", null, "Treino não encontrado.");
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private RoutineView view(WorkoutRoutine routine) {
        return views(routine.getUserId(), List.of(routine)).getFirst();
    }

    /** A fixed number of queries, whatever the number of routines, workouts and exercises. */
    private List<RoutineView> views(Long owner, List<WorkoutRoutine> source) {
        Map<Long, List<RoutineWorkout>> workoutsOf = workouts.findByUserIdAndRoutineIdInOrderByPosition(owner,
            source.stream().map(WorkoutRoutine::getId).toList()).stream().collect(groupingBy(RoutineWorkout::getRoutineId));
        List<Long> workoutIds = workoutsOf.values().stream().flatMap(List::stream).map(RoutineWorkout::getId).toList();
        List<RoutineExercise> planned = exercises.findByUserIdAndWorkoutIdInOrderByPosition(owner, workoutIds);
        Map<Long, LastOfWorkout> lastOf = sessions.lastOfWorkouts(owner, workoutIds).stream().collect(toMap(LastOfWorkout::workoutId, identity()));

        Set<ExerciseRef> refs = planned.stream().map(RoutineExercise::getExercise).collect(toSet());
        Map<ExerciseRef, ExerciseSummary> summaries = library.find(owner, refs);
        Map<ExerciseRef, NoteView> notesOf = notes.of(owner, refs);
        Map<ExerciseRef, LastSession> lastSessions = history.last(owner, refs, ExerciseHistory.NOW);
        // A custom exercise deleted between the reads is left out.
        Map<Long, List<RoutineExerciseView>> exercisesOf = planned.stream().filter(e -> summaries.containsKey(e.getExercise()))
            .collect(groupingBy(RoutineExercise::getWorkoutId, collectingAndThen(toList(), own -> {
                // One that lost an exercise, deleted by the person, may no longer be a superset.
                List<Integer> supersets = Superset.renumbered(own.stream().map(RoutineExercise::getSuperset).toList());
                return IntStream.range(0, own.size()).mapToObj(i -> {
                    RoutineExercise e = own.get(i);
                    return new RoutineExerciseView(summaries.get(e.getExercise()), e.getSets(), e.getRepsMin(), e.getRepsMax(),
                        ProgressionView.of(e.getProgression()), DropPlanView.of(e.getDropSet()), supersets.get(i), notesOf.get(e.getExercise()), lastSessions.get(e.getExercise()));
                }).toList();
            })));

        return source.stream().map(routine -> {
            List<RoutineWorkout> own = workoutsOf.getOrDefault(routine.getId(), List.of());
            List<RoutineWorkoutView> views = own.stream().map(workout -> new RoutineWorkoutView(workout.getId(), workout.getName(), workout.getWeekdays(),
                Optional.ofNullable(lastOf.get(workout.getId())).map(LastOfWorkout::startedAt).orElse(null),
                exercisesOf.getOrDefault(workout.getId(), List.of()))).toList();
            return new RoutineView(routine.getId(), routine.getVersion(), routine.getName(), routine.getMode(), routine.isActive(),
                RoutineSchedule.next(routine.getMode(), own.stream().map(workout -> slot(workout, lastOf.get(workout.getId()))).toList(), WeightLogs.today(clock)), views);
        }).toList();
    }

    private static RoutineSchedule.Slot slot(RoutineWorkout workout, LastOfWorkout last) {
        return new RoutineSchedule.Slot(workout.getId(), workout.getWeekdays(), last == null ? null : last.sessionId(),
            last == null ? null : last.startedAt().atZone(ProductClockConfiguration.ZONE).toLocalDate());
    }
}
