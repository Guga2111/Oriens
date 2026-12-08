package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.LibraryEntry;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Every query carries the owner: an entry of another account is simply absent. */
public interface LibraryEntryRepository extends JpaRepository<LibraryEntry, Long> {
    Optional<LibraryEntry> findByIdAndUserId(Long id, Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndMediaItemId(Long userId, Long mediaItemId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from LibraryEntry e where e.id = :id and e.userId = :ownerId")
    Optional<LibraryEntry> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);

    /** Pinned entries first, most recently pinned first, then the latest activity. */
    @Query(value = """
        select e from LibraryEntry e where e.userId = :ownerId
          and (:status is null or e.status = :status)
          and (:type is null or exists (select 1 from MediaItem m where m.id = e.mediaItemId and m.type = :type))
        order by case when e.pinnedAt is null then 1 else 0 end, e.pinnedAt desc, e.lastActivityAt desc, e.id desc
        """, countQuery = """
        select count(e) from LibraryEntry e where e.userId = :ownerId
          and (:status is null or e.status = :status)
          and (:type is null or exists (select 1 from MediaItem m where m.id = e.mediaItemId and m.type = :type))
        """)
    Page<LibraryEntry> page(@Param("ownerId") Long ownerId, @Param("type") MediaType type,
                            @Param("status") ConsumptionStatus status, Pageable page);
}
