package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionCycle;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ConsumptionCycleRepository extends JpaRepository<ConsumptionCycle, Long> {
    /** The latest cycle of each entry, in one query for a whole page. */
    @Query("""
        select c from ConsumptionCycle c where c.userId = :ownerId and c.entryId in :entryIds
          and c.number = (select max(o.number) from ConsumptionCycle o where o.entryId = c.entryId)
        """)
    List<ConsumptionCycle> latest(@Param("ownerId") Long ownerId, @Param("entryIds") Collection<Long> entryIds);

    /** Every cycle of one of the owner's entries, oldest first. */
    List<ConsumptionCycle> findByEntryIdAndUserIdOrderByNumberAsc(Long entryId, Long userId);

    record EntryRating(Long entryId, Integer rating) {}

    /** The rating of the most recent rated cycle of each entry, in one query; entries never rated are absent. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionCycleRepository$EntryRating(c.entryId, c.rating)
        from ConsumptionCycle c where c.userId = :ownerId and c.entryId in :entryIds
          and c.number = (select max(o.number) from ConsumptionCycle o where o.entryId = c.entryId and o.rating is not null)
        """)
    List<EntryRating> latestRatings(@Param("ownerId") Long ownerId, @Param("entryIds") Collection<Long> entryIds);

    /** Locks the latest cycle of an entry; the caller already holds the entry lock (order user → entry → cycle). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select c from ConsumptionCycle c where c.userId = :ownerId and c.entryId = :entryId
          and c.number = (select max(o.number) from ConsumptionCycle o where o.entryId = :entryId)
        """)
    Optional<ConsumptionCycle> lockLatest(@Param("ownerId") Long ownerId, @Param("entryId") Long entryId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ConsumptionCycle c where c.id = :id and c.entryId = :entryId and c.userId = :ownerId")
    Optional<ConsumptionCycle> lockOwned(@Param("id") Long id, @Param("entryId") Long entryId, @Param("ownerId") Long ownerId);

    /** Closed cycles of one day for the Resumo, by state, type and rating. */
    record ClosedDay(LocalDate day, ConsumptionStatus status, MediaType type, Integer rating, long cycles) {}

    /** The owner's cycles completed or dropped between two product dates, counted in the database. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionCycleRepository$ClosedDay(c.finishedOn, c.status, m.type,
               c.rating, count(c))
        from ConsumptionCycle c, LibraryEntry e, MediaItem m
        where c.userId = :ownerId and e.id = c.entryId and e.userId = :ownerId and m.id = e.mediaItemId
          and c.status in (com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.COMPLETED,
                           com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.DROPPED)
          and c.finishedOn between :from and :to
        group by c.finishedOn, c.status, m.type, c.rating
        """)
    List<ClosedDay> closed(@Param("ownerId") Long ownerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** An entry consumed more than once, with its item and how many cycles it has. */
    record Revisited(Long entryId, MediaItem item, long cycles) {}

    /**
     * The owner's entries with a cycle after the first one (Reassistir, Rejogar, Reler) started between two product
     * dates, counted in the database: most cycles first, then the latest revisit.
     */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionCycleRepository$Revisited(e.id, m, count(c))
        from LibraryEntry e, MediaItem m, ConsumptionCycle c
        where e.userId = :ownerId and m.id = e.mediaItemId and c.entryId = e.id and c.userId = :ownerId
        group by e.id, m
        having count(c) > 1 and sum(case when c.number > 1 and c.startedOn between :from and :to then 1 else 0 end) > 0
        order by count(c) desc, max(c.startedOn) desc, e.id desc
        """)
    List<Revisited> revisited(@Param("ownerId") Long ownerId, @Param("from") LocalDate from, @Param("to") LocalDate to,
                              Pageable limit);
}
