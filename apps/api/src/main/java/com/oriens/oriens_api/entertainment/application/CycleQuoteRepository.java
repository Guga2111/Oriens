package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CycleQuote;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner: a quote of another account is simply absent. */
public interface CycleQuoteRepository extends JpaRepository<CycleQuote, Long> {
    record Numbered(CycleQuote quote, int cycleNumber) {}

    /** The quotes of every cycle of one of the owner's entries: latest cycle first, then the most recent day. */
    @Query(value = """
        select new com.oriens.oriens_api.entertainment.application.CycleQuoteRepository$Numbered(q, c.number)
        from CycleQuote q join ConsumptionCycle c on c.id = q.cycleId and c.userId = q.userId
        where q.userId = :ownerId and c.entryId = :entryId
        order by c.number desc, q.quotedOn desc, q.id desc
        """, countQuery = """
        select count(q) from CycleQuote q join ConsumptionCycle c on c.id = q.cycleId and c.userId = q.userId
        where q.userId = :ownerId and c.entryId = :entryId
        """)
    Page<Numbered> ofEntry(@Param("ownerId") Long ownerId, @Param("entryId") Long entryId, Pageable page);

    record CycleCount(Long cycleId, long quotes) {}

    /** How many quotes each cycle has, in one query; cycles without quotes are absent. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.CycleQuoteRepository$CycleCount(q.cycleId, count(q))
        from CycleQuote q where q.userId = :ownerId and q.cycleId in :cycleIds group by q.cycleId
        """)
    List<CycleCount> counts(@Param("ownerId") Long ownerId, @Param("cycleIds") Collection<Long> cycleIds);

    boolean existsByIdAndUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select q from CycleQuote q where q.id = :id and q.userId = :ownerId and exists (
          select 1 from ConsumptionCycle c where c.id = q.cycleId and c.entryId = :entryId and c.userId = :ownerId)
        """)
    Optional<CycleQuote> lockOwned(@Param("id") Long id, @Param("entryId") Long entryId, @Param("ownerId") Long ownerId);
}
