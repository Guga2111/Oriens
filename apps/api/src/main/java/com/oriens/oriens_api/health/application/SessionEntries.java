package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.ExerciseViews.ExerciseSummary;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.domain.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.*;

/**
 * The exercises of a session and their sets. Nothing here touches the routine. Which exercises a session has is guarded
 * by the version of the session; each set has its own, so marking one never conflicts with marking the next.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class SessionEntries {
    private static final int MAX_EXERCISES = 50;
    private static final int MAX_SETS = 50;
    /** What an exercise chosen during the workout starts with. */
    private static final List<SetType> DEFAULT_SETS = Collections.nCopies(3, SetType.WORKING);
    private static final int DEFAULT_REPS = 10;

    private final WorkoutSessionRepository sessions;
    private final SessionExerciseRepository exercises;
    private final WorkoutSetRepository sets;
    private final ExerciseLibrary library;
    private final ExerciseHistory history;
    private final SessionViews views;
    private final HealthWrites writes;
    private final EntityManager em;
    private final Clock clock;

    /** Copies the workout of a routine into a session that has just started. */
    void plan(WorkoutSession session, List<RoutineExercise> planned) {
        List<ExerciseRef> refs = planned.stream().map(RoutineExercise::getExercise).toList();
        Map<ExerciseRef, ExerciseSummary> chosen = library.require(session.getUserId(), refs);
        Map<ExerciseRef, LastSession> last = history.last(session.getUserId(), refs, session.getId());
        for (RoutineExercise e : planned) {
            SessionExercise added = exercises.save(new SessionExercise(session.getUserId(), session.getId(), e.getPosition(),
                snapshot(chosen.get(e.getExercise())), e.getRepsMin(), e.getRepsMax()));
            addPlanned(added, Collections.nCopies(e.getSets(), SetType.WORKING), last.get(e.getExercise()), e.getRepsMin());
        }
        em.flush();
    }

    /** Adds the exercises at the end, in the order they were chosen. */
    public SessionView add(Long owner, Long sessionId, List<ExerciseRef> chosen) {
        writes.lock(owner);
        WorkoutSession session = underWay(owner, sessionId);
        List<SessionExercise> own = exercisesOf(session);
        Set<ExerciseRef> all = new HashSet<>(own.stream().map(SessionExercise::getExercise).toList());
        if (!chosen.stream().allMatch(all::add)) throw repeated();
        if (all.size() > MAX_EXERCISES)
            throw new WorkDomainException("EXERCISE_LIMIT", null, "Um treino tem até " + MAX_EXERCISES + " exercícios.");
        Map<ExerciseRef, ExerciseSummary> found = library.require(owner, chosen);
        Map<ExerciseRef, LastSession> last = history.last(owner, chosen, sessionId);
        int position = own.isEmpty() ? 0 : own.getLast().getPosition() + 1;
        for (ExerciseRef exercise : chosen)
            enter(session, position++, found.get(exercise), DEFAULT_SETS, last.get(exercise));
        return changed(session);
    }

    /**
     * Puts another exercise in the place of one, with the sets that were still to do. The sets already done stay with
     * the exercise they were done in, and the new one comes right after it.
     */
    public SessionView swap(Long owner, Long sessionId, Long sessionExerciseId, long expectedVersion, ExerciseRef other) {
        writes.lock(owner);
        WorkoutSession session = underWay(owner, sessionId);
        List<SessionExercise> own = exercisesOf(session);
        SessionExercise replaced = in(own, sessionExerciseId);
        if (replaced.getExercise().equals(other)) return views.session(session);
        HealthWrites.checkVersion(session.getVersion(), expectedVersion);
        if (own.stream().anyMatch(exercise -> exercise.getExercise().equals(other))) throw repeated();
        ExerciseSummary found = library.require(owner, List.of(other)).get(other);

        List<WorkoutSet> all = setsOf(replaced);
        List<WorkoutSet> pending = all.stream().filter(set -> !set.isDone()).toList();
        boolean keep = pending.size() < all.size();
        if (keep) {
            sets.deleteAll(pending);
            own.stream().filter(exercise -> exercise.getPosition() > replaced.getPosition()).forEach(exercise -> exercise.moveTo(exercise.getPosition() + 1));
        } else {
            exercises.delete(replaced);
        }
        enter(session, replaced.getPosition() + (keep ? 1 : 0), found,
            pending.isEmpty() ? DEFAULT_SETS : pending.stream().map(WorkoutSet::getType).toList(),
            history.last(owner, List.of(other), sessionId).get(other));
        return changed(session);
    }

    /** Takes the exercise out with all its sets. A finished session keeps at least one. */
    public SessionView remove(Long owner, Long sessionId, Long sessionExerciseId, long expectedVersion) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, sessionId);
        List<SessionExercise> own = exercisesOf(session);
        SessionExercise removed = in(own, sessionExerciseId);
        HealthWrites.checkVersion(session.getVersion(), expectedVersion);
        if (session.isFinished() && own.size() == 1) throw lastOfTheSession();
        exercises.delete(removed);
        return changed(session);
    }

    @Transactional(readOnly = true)
    public boolean hasSet(Long owner, Long sessionId, Long setId) {
        return sets.findOfSession(setId, sessionId, owner).isPresent();
    }

    /** Adds a set at the end of the exercise, done or still to do. */
    public SetView addSet(Long owner, Long sessionId, Long sessionExerciseId, SetData data) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, sessionId);
        SessionExercise exercise = in(exercisesOf(session), sessionExerciseId);
        check(session, data);
        List<WorkoutSet> own = setsOf(exercise);
        if (own.size() >= MAX_SETS) throw new WorkDomainException("SET_LIMIT", null, "Um exercício tem até " + MAX_SETS + " séries.");
        int position = own.isEmpty() ? 0 : own.getLast().getPosition() + 1;
        return views.set(sets.saveAndFlush(new WorkoutSet(owner, sessionExerciseId, position, data, doneAt(session))), exercise);
    }

    /**
     * Replaces the set. Sending again what is already saved answers the same without a conflict, as the first answer may
     * have been lost: the set stays one and so does its record.
     */
    public SetView writeSet(Long owner, Long sessionId, Long setId, long expectedVersion, SetData data) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, sessionId);
        WorkoutSet set = sets.findOfSession(setId, sessionId, owner).orElseThrow(SessionEntries::missingSet);
        if (!set.has(data)) {
            HealthWrites.checkVersion(set.getVersion(), expectedVersion);
            check(session, data);
            set.write(data, doneAt(session));
            sets.flush();
        }
        return views.set(set, exercises.findById(set.getSessionExerciseId()).orElseThrow());
    }

    /** In a finished session, an exercise leaves with its last set, and the last set of all cannot leave. */
    public void removeSet(Long owner, Long sessionId, Long setId, long expectedVersion) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, sessionId);
        WorkoutSet set = sets.findOfSession(setId, sessionId, owner).orElseThrow(SessionEntries::missingSet);
        HealthWrites.checkVersion(set.getVersion(), expectedVersion);
        List<SessionExercise> own = exercisesOf(session);
        SessionExercise exercise = in(own, set.getSessionExerciseId());
        boolean leaves = session.isFinished() && setsOf(exercise).size() == 1;
        if (leaves && own.size() == 1) throw lastOfTheSession();
        sets.delete(set);
        sets.flush();
        if (leaves) {
            exercises.delete(exercise);
            touch(session);
        }
    }

    private void enter(WorkoutSession session, int position, ExerciseSummary exercise, List<SetType> types, LastSession last) {
        SessionExercise added = exercises.save(new SessionExercise(session.getUserId(), session.getId(), position, snapshot(exercise), null, null));
        addPlanned(added, types, last, DEFAULT_REPS);
    }

    /** Each planned set starts with the weight and the repetitions of the same set of the last time, or of its last one. */
    private void addPlanned(SessionExercise exercise, List<SetType> types, LastSession last, int reps) {
        Map<Boolean, List<LastSet>> before = new HashMap<>();
        if (last != null) last.sets().forEach(set -> before.computeIfAbsent(set.type().isEffective(), unused -> new ArrayList<>()).add(set));
        Map<Boolean, Integer> used = new HashMap<>();
        List<WorkoutSet> planned = new ArrayList<>();
        for (SetType type : types) {
            List<LastSet> same = before.getOrDefault(type.isEffective(), List.of());
            int index = used.merge(type.isEffective(), 1, Integer::sum) - 1;
            LastSet previous = same.isEmpty() ? null : same.get(Math.min(index, same.size() - 1));
            SetData data = new SetData(type, previous == null ? null : previous.weightKg(), previous == null ? Integer.valueOf(reps) : previous.reps(), null, false);
            planned.add(new WorkoutSet(exercise.getUserId(), exercise.getId(), planned.size(), data, null));
        }
        sets.saveAll(planned);
    }

    private static SessionExercise.Snapshot snapshot(ExerciseSummary e) {
        return new SessionExercise.Snapshot(ExerciseRef.of(e.source(), e.id()), e.name(), e.primaryMuscle(), e.secondaryMuscles(), e.equipment());
    }

    /** The exercises changed: the version of the session moves although its row did not. */
    private SessionView changed(WorkoutSession session) {
        touch(session);
        return views.session(session);
    }

    private void touch(WorkoutSession session) {
        em.flush();
        em.lock(session, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    /** A set written into a finished session belongs to that day, not to the day of the correction. */
    private Instant doneAt(WorkoutSession session) {
        return session.isFinished() ? session.getFinishedAt() : clock.instant();
    }

    private static void check(WorkoutSession session, SetData data) {
        if (data.done() && data.weightKg() == null) throw incomplete("weightKg", "Informe a carga da série feita. Sem carga, use 0.");
        if (data.done() && data.reps() == null) throw incomplete("reps", "Informe as repetições da série feita.");
        if (session.isFinished() && !data.done())
            throw new WorkDomainException("SESSION_FINISHED", "done", "O treino já foi encerrado. Exclua a série em vez de desmarcar.");
    }

    private WorkoutSession underWay(Long owner, Long id) {
        WorkoutSession session = owned(owner, id);
        if (session.isFinished())
            throw new WorkDomainException("SESSION_FINISHED", null, "O treino já foi encerrado. Só dá para corrigir as séries feitas.");
        return session;
    }

    private WorkoutSession owned(Long owner, Long id) {
        return sessions.findByIdAndUserId(id, owner).orElseThrow(SessionEntries::missingSession);
    }

    private List<SessionExercise> exercisesOf(WorkoutSession session) {
        return exercises.findByUserIdAndSessionIdInOrderByPosition(session.getUserId(), List.of(session.getId()));
    }

    private List<WorkoutSet> setsOf(SessionExercise exercise) {
        return sets.findByUserIdAndSessionExerciseIdInOrderByPosition(exercise.getUserId(), List.of(exercise.getId()));
    }

    private static SessionExercise in(List<SessionExercise> exercises, Long id) {
        return exercises.stream().filter(exercise -> exercise.getId().equals(id)).findFirst()
            .orElseThrow(() -> new WorkDomainException("NOT_FOUND", null, "O exercício não está neste treino."));
    }

    static WorkDomainException missingSession() {
        return new WorkDomainException("NOT_FOUND", null, "Treino não encontrado.");
    }

    private static WorkDomainException missingSet() {
        return new WorkDomainException("NOT_FOUND", null, "Série não encontrada.");
    }

    private static WorkDomainException repeated() {
        return new WorkDomainException("EXERCISE_REPEATED", "exercise", "O exercício já está neste treino.");
    }

    private static WorkDomainException incomplete(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private static WorkDomainException lastOfTheSession() {
        return new WorkDomainException("SESSION_NEEDS_A_SET", null, "O treino precisa de pelo menos uma série. Exclua o treino para tirar todas.");
    }
}
