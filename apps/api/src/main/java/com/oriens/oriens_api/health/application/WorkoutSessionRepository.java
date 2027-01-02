package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.SessionStatus;
import com.oriens.oriens_api.health.domain.WorkoutSession;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Every query carries the owner: a session of another account is simply absent. An account has one session at a time, so
 * their ids follow the order in which they began.
 */
public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, Long> {
    /** The last finished session of a workout. */
    record LastOfWorkout(Long workoutId, Long sessionId, Instant startedAt) {}

    Optional<WorkoutSession> findByIdAndUserId(Long id, Long userId);

    Optional<WorkoutSession> findByUserIdAndStatus(Long userId, SessionStatus status);

    Page<WorkoutSession> findByUserIdAndStatusOrderByIdDesc(Long userId, SessionStatus status, Pageable page);

    boolean existsByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndStatus(Long userId, SessionStatus status);

    @Query("""
        select new com.oriens.oriens_api.health.application.WorkoutSessionRepository$LastOfWorkout(s.routineWorkoutId, max(s.id), max(s.startedAt))
        from WorkoutSession s
        where s.userId = :owner and s.status = FINISHED and s.routineWorkoutId in :workouts
        group by s.routineWorkoutId
        """)
    List<LastOfWorkout> lastOfWorkouts(@Param("owner") Long owner, @Param("workouts") Collection<Long> workoutIds);
}
