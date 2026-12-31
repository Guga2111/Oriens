package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.WorkoutViews.*;
import com.oriens.oriens_api.health.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.*;

/**
 * The life of a session: it starts, one at a time per account, and ends saved or, without any set done, discarded. The
 * account lock makes two starts wait for each other and the partial unique index is the guarantee behind it.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class WorkoutSessions {
    private static final int PAGE_MAX = 100;

    private final WorkoutSessionRepository sessions;
    private final SessionExerciseRepository exercises;
    private final WorkoutSetRepository sets;
    private final RoutineWorkoutRepository workouts;
    private final RoutineExerciseRepository planned;
    private final SessionEntries entries;
    private final SessionViews views;
    private final HealthWrites writes;
    private final Clock clock;

    /** The finished sessions, the latest first. */
    @Transactional(readOnly = true)
    public PageResponse<SessionSummary> history(Long owner, int page, int size) {
        if (page < 0 || size < 1 || size > PAGE_MAX || (long) page * size > Integer.MAX_VALUE)
            throw new WorkDomainException("INVALID_REQUEST", "page", "Paginação inválida (size: 1–" + PAGE_MAX + ").");
        var found = sessions.findByUserIdAndStatusOrderByIdDesc(owner, SessionStatus.FINISHED, PageRequest.of(page, size));
        return PageResponse.of(views.summaries(owner, found.getContent()), found.getPageable(), found.getTotalElements());
    }

    @Transactional(readOnly = true)
    public CurrentSessionView current(Long owner) {
        return new CurrentSessionView(sessions.findByUserIdAndStatus(owner, SessionStatus.IN_PROGRESS).map(views::session).orElse(null));
    }

    @Transactional(readOnly = true)
    public SessionView get(Long owner, Long id) {
        return views.session(owned(owner, id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return sessions.existsByIdAndUserId(id, owner);
    }

    /**
     * Without a workout it is a free session, with no exercise. {@code replacedId} is the session under way that the
     * person agreed to end; any other one under way refuses the start.
     */
    public SessionView start(Long owner, Long workoutId, Long replacedId) {
        writes.lock(owner);
        RoutineWorkout workout = workoutId == null ? null
            : workouts.findByIdAndUserId(workoutId, owner).orElseThrow(WorkoutRoutines::missingWorkout);
        if (replacedId != null) {
            WorkoutSession replaced = owned(owner, replacedId);
            // It may have been forgotten for days, so it ends with its last set and not now.
            if (!replaced.isFinished()) end(replaced, null);
        }
        if (sessions.existsByUserIdAndStatus(owner, SessionStatus.IN_PROGRESS))
            throw new WorkDomainException("SESSION_IN_PROGRESS", null, "Você já tem um treino em andamento. Continue ou encerre antes de começar outro.");
        WorkoutSession session = sessions.saveAndFlush(new WorkoutSession(owner, workout, clock.instant()));
        if (workout != null) entries.plan(session, planned.findByUserIdAndWorkoutIdInOrderByPosition(owner, List.of(workout.getId())));
        return views.session(session);
    }

    /** Ending again a session that was saved answers the same, as the first answer may have been lost. */
    public SessionEnd finish(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, id);
        if (!session.isFinished()) {
            HealthWrites.checkVersion(session.getVersion(), expectedVersion);
            if (!end(session, clock.instant())) return new SessionEnd(SessionEnd.Outcome.DISCARDED, null);
        }
        return new SessionEnd(SessionEnd.Outcome.SAVED, views.session(session));
    }

    /** Removes the session with its sets, under way or from the history. */
    public void delete(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        WorkoutSession session = owned(owner, id);
        HealthWrites.checkVersion(session.getVersion(), expectedVersion);
        sessions.delete(session);
        sessions.flush();
    }

    /**
     * Keeps only what was done. Without an instant, the session ends with its last set.
     *
     * @return whether there was anything to keep; if not, the session is gone
     */
    private boolean end(WorkoutSession session, Instant at) {
        List<SessionExercise> own = exercises.findByUserIdAndSessionIdInOrderByPosition(session.getUserId(), List.of(session.getId()));
        List<WorkoutSet> all = sets.findByUserIdAndSessionExerciseIdInOrderByPosition(session.getUserId(), own.stream().map(SessionExercise::getId).toList());
        List<WorkoutSet> done = all.stream().filter(WorkoutSet::isDone).toList();
        if (done.isEmpty()) {
            sessions.delete(session);
        } else {
            Set<Long> worked = new HashSet<>(done.stream().map(WorkoutSet::getSessionExerciseId).toList());
            sets.deleteAll(all.stream().filter(set -> !set.isDone()).toList());
            exercises.deleteAll(own.stream().filter(exercise -> !worked.contains(exercise.getId())).toList());
            session.finish(at != null ? at : done.stream().map(WorkoutSet::getCompletedAt).max(Comparator.naturalOrder()).orElseThrow());
        }
        sessions.flush();
        return !done.isEmpty();
    }

    private WorkoutSession owned(Long owner, Long id) {
        return sessions.findByIdAndUserId(id, owner).orElseThrow(SessionEntries::missingSession);
    }
}
