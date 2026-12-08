package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionCycle;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
