package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaExternalRef;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MediaExternalRefRepository extends JpaRepository<MediaExternalRef, Long> {
    /** Locks the reference row of an existing item, with the item, so concurrent refreshes apply one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from MediaExternalRef r join fetch r.item where r.provider = :provider and r.externalId = :externalId")
    Optional<MediaExternalRef> lockByRef(@Param("provider") String provider, @Param("externalId") String externalId);

    Optional<MediaExternalRef> findFirstByItemIdOrderByIdAsc(Long itemId);
}
