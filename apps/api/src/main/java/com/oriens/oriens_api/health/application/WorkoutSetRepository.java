package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner. The ones about the past read all the exercises they are asked about at once. */
public interface WorkoutSetRepository extends JpaRepository<WorkoutSet, Long> {
    /** A set of the last finished session of an exercise. */
    record LastSet(Long catalogExerciseId, Long customExerciseId, Long sessionId, Instant startedAt,
                   SetType type, BigDecimal weightKg, Integer reps, Integer rir, List<SetDrop> drops) {}

    /** An effective set that was done. */
    record DoneSet(Long setId, Long sessionId, Long catalogExerciseId, Long customExerciseId, BigDecimal weightKg, Integer reps) {}

    /** A recent effective set and the exercise it belongs to. */
    record RecentSet(Long sessionId, String sessionName, SessionExercise exercise, WorkoutSet set) {}

    /** A set with the exercise and the session it belongs to. */
    record SessionSet(WorkoutSession session, SessionExercise exercise, WorkoutSet set) {}

    List<WorkoutSet> findByUserIdAndSessionExerciseIdInOrderByPosition(Long userId, Collection<Long> sessionExerciseIds);

    @Query("""
        select w from WorkoutSet w join SessionExercise e on e.id = w.sessionExerciseId
        where w.id = :id and w.userId = :owner and e.sessionId = :session
        """)
    Optional<WorkoutSet> findOfSession(@Param("id") Long id, @Param("session") Long sessionId, @Param("owner") Long owner);

    /** All the past of the exercises, in the order it was done. */
    @Query("""
        select new com.oriens.oriens_api.health.application.WorkoutSetRepository$DoneSet(w.id, e.sessionId,
            e.exercise.catalogExerciseId, e.exercise.customExerciseId, w.weightKg, w.reps)
        from WorkoutSet w join SessionExercise e on e.id = w.sessionExerciseId
        where w.userId = :owner and w.completedAt is not null and w.type <> WARMUP
            and (e.exercise.catalogExerciseId in :catalog or e.exercise.customExerciseId in :custom)
        order by e.sessionId, w.completedAt, w.id
        """)
    List<DoneSet> doneOf(@Param("owner") Long owner, @Param("catalog") Collection<Long> catalogIds, @Param("custom") Collection<Long> customIds);

    /**
     * The sets of the last finished session of each exercise before the given one, in their order. An exercise only
     * enters a session under way, so its highest row is the latest. One done only as warm-up does not count.
     */
    @Query("""
        select new com.oriens.oriens_api.health.application.WorkoutSetRepository$LastSet(e.exercise.catalogExerciseId,
            e.exercise.customExerciseId, s.id, s.startedAt, w.type, w.weightKg, w.reps, w.rir, w.drops)
        from WorkoutSet w join SessionExercise e on e.id = w.sessionExerciseId join WorkoutSession s on s.id = e.sessionId
        where e.id in (
            select max(x.id) from SessionExercise x join WorkoutSession t on t.id = x.sessionId
            where x.userId = :owner and t.status = FINISHED and t.id < :before
                and (x.exercise.catalogExerciseId in :catalog or x.exercise.customExerciseId in :custom)
                and exists (select 1 from WorkoutSet y where y.sessionExerciseId = x.id and y.type <> WARMUP)
            group by x.exercise.catalogExerciseId, x.exercise.customExerciseId)
        order by e.id, w.position
        """)
    List<LastSet> lastOf(@Param("owner") Long owner, @Param("before") long beforeSession,
                         @Param("catalog") Collection<Long> catalogIds, @Param("custom") Collection<Long> customIds);

    @Query("""
        select new com.oriens.oriens_api.health.application.WorkoutSetRepository$RecentSet(s.id, s.name, e, w)
        from WorkoutSet w join SessionExercise e on e.id = w.sessionExerciseId join WorkoutSession s on s.id = e.sessionId
        where w.userId = :owner and w.completedAt > :since and w.type <> WARMUP
        order by w.completedAt, w.id
        """)
    List<RecentSet> effectiveSince(@Param("owner") Long owner, @Param("since") Instant since);

    /** Every set of the sessions that began in a period, whatever their state, in the order of the session. */
    @Query("""
        select new com.oriens.oriens_api.health.application.WorkoutSetRepository$SessionSet(s, e, w)
        from WorkoutSet w join SessionExercise e on e.id = w.sessionExerciseId join WorkoutSession s on s.id = e.sessionId
        where s.userId = :owner and s.startedAt >= :from and s.startedAt < :until
        order by s.id, e.position, w.position
        """)
    List<SessionSet> ofSessionsBegun(@Param("owner") Long owner, @Param("from") Instant from, @Param("until") Instant until);
}
