package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaExternalRef;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MediaExternalRefRepository extends JpaRepository<MediaExternalRef, Long> {
    /** Locks the reference row of an existing item, with the item, so concurrent refreshes apply one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from MediaExternalRef r join fetch r.item where r.provider = :provider and r.externalId = :externalId")
    Optional<MediaExternalRef> lockByRef(@Param("provider") String provider, @Param("externalId") String externalId);

    Optional<MediaExternalRef> findFirstByItemIdOrderByIdAsc(Long itemId);

    record StaleRef(Long id, String provider, String externalId, MediaType type) {}

    /** References of one source whose snapshot was fetched before {@code cutoff}, in id order after {@code afterId}. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.MediaExternalRefRepository$StaleRef(r.id, r.provider, r.externalId, i.type)
        from MediaExternalRef r join r.item i
        where r.provider = :provider and i.fetchedAt < :cutoff and r.id > :afterId
        order by r.id
        """)
    List<StaleRef> stale(@Param("provider") String provider, @Param("cutoff") Instant cutoff,
                         @Param("afterId") long afterId, Pageable page);
}
