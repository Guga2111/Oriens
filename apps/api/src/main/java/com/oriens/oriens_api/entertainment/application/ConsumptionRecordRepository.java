package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionRecord;
import com.oriens.oriens_api.entertainment.domain.RecordTotals;
import com.oriens.oriens_api.entertainment.domain.RecordType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
