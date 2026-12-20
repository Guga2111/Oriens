package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionRecord;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import com.oriens.oriens_api.entertainment.domain.RecordTotals;
import com.oriens.oriens_api.entertainment.domain.RecordType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ConsumptionRecordRepository extends JpaRepository<ConsumptionRecord, Long> {
    /** Progress totals of one cycle, computed in the database from its records. */
    interface TotalsRow {
        Number getEpisodes();
        Number getMinutes();
        Number getLastPage();
        Number getPagesRead();
        Number getWatches();

        default RecordTotals totals() {
            return new RecordTotals(value(getEpisodes()), value(getMinutes()), value(getLastPage()), value(getPagesRead()),
                value(getWatches()) > 0);
        }

        private static int value(Number n) { return n == null ? 0 : Math.toIntExact(n.longValue()); }
    }

    /** Progress aggregates of one cycle, computed in the database from its records. */
    @Query("""
        select sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE and r.season > 0 then 1 else 0 end) as episodes,
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.GAME_SESSION then r.minutes else 0 end) as minutes,
               max(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.READING_SESSION then r.endPage end) as lastPage,
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.READING_SESSION then r.endPage - r.startPage else 0 end) as pagesRead,
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.WATCH then 1 else 0 end) as watches
        from ConsumptionRecord r where r.cycleId = :cycleId and r.userId = :ownerId
        """)
    TotalsRow totals(@Param("cycleId") Long cycleId, @Param("ownerId") Long ownerId);

    record WatchedEpisode(Long cycleId, Integer season, Integer episode) {}

    /** Watched episodes of many cycles at once. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository$WatchedEpisode(r.cycleId, r.season, r.episode)
        from ConsumptionRecord r
        where r.userId = :ownerId and r.cycleId in :cycleIds and r.type = com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE
        """)
    List<WatchedEpisode> episodes(@Param("ownerId") Long ownerId, @Param("cycleIds") Collection<Long> cycleIds);

    @Query("""
        select r from ConsumptionRecord r where r.userId = :ownerId and r.cycleId = :cycleId
        order by r.occurredOn desc, r.id desc
        """)
    List<ConsumptionRecord> ofCycle(@Param("ownerId") Long ownerId, @Param("cycleId") Long cycleId);

    @Query("""
        select r from ConsumptionRecord r where r.id = :id and r.userId = :ownerId
          and r.cycleId in (select c.id from ConsumptionCycle c where c.entryId = :entryId and c.userId = :ownerId)
        """)
    Optional<ConsumptionRecord> findOwned(@Param("id") Long id, @Param("entryId") Long entryId, @Param("ownerId") Long ownerId);

    Optional<ConsumptionRecord> findByCycleIdAndUserIdAndTypeAndSeasonAndEpisode(
        Long cycleId, Long userId, RecordType type, Integer season, Integer episode);

    boolean existsByIdAndUserId(Long id, Long userId);

    record Location(Long entryId, Long cycleId) {}

    /** Where one of the owner's records belongs, read before locking its entry and cycle. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository$Location(c.entryId, c.id)
        from ConsumptionRecord r, ConsumptionCycle c
        where r.id = :id and r.userId = :ownerId and c.id = r.cycleId and c.userId = :ownerId
        """)
    Optional<Location> locate(@Param("id") Long id, @Param("ownerId") Long ownerId);

    /** Flow of one day for the Resumo: episodes, watched minutes at the item's runtime, minutes played and pages read. */
    record FlowDay(LocalDate day, long episodes, long watchedMinutes, long playedMinutes, long pagesRead) {}

    /** The owner's progress records between two product dates, summed per day in the database. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository$FlowDay(r.occurredOn,
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE then 1 else 0 end),
               sum(case when m.runtimeMinutes is not null and r.type in (com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE,
                   com.oriens.oriens_api.entertainment.domain.RecordType.WATCH) then m.runtimeMinutes else 0 end),
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.GAME_SESSION then r.minutes else 0 end),
               sum(case when r.type = com.oriens.oriens_api.entertainment.domain.RecordType.READING_SESSION then r.endPage - r.startPage else 0 end))
        from ConsumptionRecord r, ConsumptionCycle c, LibraryEntry e, MediaItem m
        where r.userId = :ownerId and c.id = r.cycleId and c.userId = :ownerId and e.id = c.entryId and e.userId = :ownerId
          and m.id = e.mediaItemId and r.occurredOn between :from and :to
          and r.type in (com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE, com.oriens.oriens_api.entertainment.domain.RecordType.WATCH,
                         com.oriens.oriens_api.entertainment.domain.RecordType.GAME_SESSION, com.oriens.oriens_api.entertainment.domain.RecordType.READING_SESSION)
        group by r.occurredOn
        """)
    List<FlowDay> flow(@Param("ownerId") Long ownerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** How many of the owner's entries became planned (positive) or stopped being planned (negative) on one day. */
    interface BacklogChange {
        LocalDate getDay();
        long getDelta();
    }

    /**
     * The days the owner's backlog changed, oldest first. An entry is planned on a day when it was added by then
     * (product date) and its latest STATUS record up to that day, if any, moved it to PLANNED; each span of days
     * planned adds one on its first day and takes it back on the day it ends. Summing the changes up to a day gives
     * the number of entries planned on that day.
     */
    @Query(nativeQuery = true, value = """
        with status as (
            select c.entry_id, r.occurred_on, r.to_status,
                   lead(r.occurred_on) over (partition by c.entry_id order by r.occurred_on, r.created_at, r.id) as next_on
            from consumption_record r
            join consumption_cycle c on c.id = r.cycle_id and c.user_id = :ownerId
            where r.user_id = :ownerId and r.type = 'STATUS'
        ), entry as (
            select e.id, cast(timezone(:zone, e.created_at) as date) as added_on,
                   (select min(s.occurred_on) from status s where s.entry_id = e.id) as first_on
            from library_entry e
            where e.user_id = :ownerId
        ), planned as (
            select n.added_on as from_on, n.first_on as until_on from entry n
            union all
            select greatest(s.occurred_on, n.added_on), s.next_on
            from status s join entry n on n.id = s.entry_id
            where s.to_status = 'PLANNED'
        ), spans as (
            select from_on, until_on from planned where until_on is null or until_on > from_on
        )
        select d.day as day, sum(d.delta) as delta
        from (select from_on as day, 1 as delta from spans
              union all
              select until_on, -1 from spans where until_on is not null) d
        group by d.day
        order by d.day
        """)
    List<BacklogChange> backlogChanges(@Param("ownerId") Long ownerId, @Param("zone") String zone);

    record Recent(Long entryId, MediaItem item, ConsumptionRecord record) {}

    /** The owner's latest records with their entry and item, newest first. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository$Recent(e.id, m, r)
        from ConsumptionRecord r, ConsumptionCycle c, LibraryEntry e, MediaItem m
        where r.userId = :ownerId and c.id = r.cycleId and c.userId = :ownerId and e.id = c.entryId and e.userId = :ownerId
          and m.id = e.mediaItemId
        order by r.occurredOn desc, r.createdAt desc, r.id desc
        """)
    List<Recent> recent(@Param("ownerId") Long ownerId, Pageable limit);

    /** Game sessions of many cycles at once, latest first. */
    @Query("""
        select r from ConsumptionRecord r
        where r.userId = :ownerId and r.cycleId in :cycleIds and r.type = com.oriens.oriens_api.entertainment.domain.RecordType.GAME_SESSION
        order by r.occurredOn desc, r.id desc
        """)
    List<ConsumptionRecord> gameSessions(@Param("ownerId") Long ownerId, @Param("cycleIds") Collection<Long> cycleIds);
}
