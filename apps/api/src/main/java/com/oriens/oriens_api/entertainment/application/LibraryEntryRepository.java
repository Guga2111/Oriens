package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.LibraryEntry;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Every query carries the owner: an entry of another account is simply absent. */
public interface LibraryEntryRepository extends JpaRepository<LibraryEntry, Long> {
    Optional<LibraryEntry> findByIdAndUserId(Long id, Long userId);

    List<LibraryEntry> findByUserIdAndStatusIn(Long userId, Collection<ConsumptionStatus> statuses, Sort sort);

    boolean existsByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndMediaItemId(Long userId, Long mediaItemId);

    record ByRef(String provider, String externalId, LibraryEntry entry) {}

    /** The owner's entries of the items known by these external ids at any source; the caller matches the provider. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.LibraryEntryRepository$ByRef(r.provider, r.externalId, e)
        from LibraryEntry e, MediaExternalRef r
        where r.item.id = e.mediaItemId and e.userId = :ownerId and r.externalId in :externalIds
        """)
    List<ByRef> ownedByExternalIds(@Param("ownerId") Long ownerId, @Param("externalIds") Collection<String> externalIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from LibraryEntry e where e.id = :id and e.userId = :ownerId")
    Optional<LibraryEntry> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);

    record StatusCount(ConsumptionStatus status, long entries) {}

    @Query("""
        select new com.oriens.oriens_api.entertainment.application.LibraryEntryRepository$StatusCount(e.status, count(e))
        from LibraryEntry e where e.userId = :ownerId group by e.status
        """)
    List<StatusCount> countByStatus(@Param("ownerId") Long ownerId);

    /** How many of the owner's entries share one list of source genre names. */
    record GenreSet(List<String> genres, long entries) {}

    /**
     * The entries consumed between two product dates (a progress record, or a cycle completed, on one of those days),
     * counted in the database per list of source genre names; the Resumo folds the lists into shared genres.
     */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.LibraryEntryRepository$GenreSet(m.genres, count(distinct e.id))
        from LibraryEntry e, MediaItem m
        where e.userId = :ownerId and m.id = e.mediaItemId
          and exists (select 1 from ConsumptionRecord r, ConsumptionCycle c
                      where r.userId = :ownerId and c.id = r.cycleId and c.userId = :ownerId and c.entryId = e.id
                        and r.occurredOn between :from and :to
                        and (r.type in (com.oriens.oriens_api.entertainment.domain.RecordType.EPISODE,
                                        com.oriens.oriens_api.entertainment.domain.RecordType.WATCH,
                                        com.oriens.oriens_api.entertainment.domain.RecordType.GAME_SESSION,
                                        com.oriens.oriens_api.entertainment.domain.RecordType.READING_SESSION)
                             or (r.type = com.oriens.oriens_api.entertainment.domain.RecordType.STATUS
                                 and r.toStatus = com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.COMPLETED)))
        group by m.genres
        """)
    List<GenreSet> consumedGenres(@Param("ownerId") Long ownerId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    record Tracked(Long entryId, ConsumptionStatus status, MediaItem item) {}

    /** The owner's planned and in-progress entries that may have a release ahead: a later date, or a series. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.LibraryEntryRepository$Tracked(e.id, e.status, m)
        from LibraryEntry e, MediaItem m
        where e.userId = :ownerId and m.id = e.mediaItemId
          and e.status in (com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.PLANNED,
                           com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.IN_PROGRESS)
          and (m.releaseDate > :today or m.type in (com.oriens.oriens_api.entertainment.domain.MediaType.SERIES,
                                                    com.oriens.oriens_api.entertainment.domain.MediaType.ANIME))
        """)
    List<Tracked> withReleaseAhead(@Param("ownerId") Long ownerId, @Param("today") LocalDate today);

    record ReleaseCandidate(LibraryEntry entry, MediaItem item) {}

    @Query("""
        select new com.oriens.oriens_api.entertainment.application.LibraryEntryRepository$ReleaseCandidate(e, m)
        from LibraryEntry e, MediaItem m
        where e.userId = :ownerId and m.id = e.mediaItemId and m.type in :types
          and e.status in (com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.PLANNED,
                           com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.IN_PROGRESS)
          and ((m.releaseDate between :from and :to and
                (m.type <> com.oriens.oriens_api.entertainment.domain.MediaType.BOOK or m.releaseDate > :today))
               or (e.status = com.oriens.oriens_api.entertainment.domain.ConsumptionStatus.IN_PROGRESS
                   and m.type in (com.oriens.oriens_api.entertainment.domain.MediaType.SERIES,
                                  com.oriens.oriens_api.entertainment.domain.MediaType.ANIME)))
        """)
    List<ReleaseCandidate> releaseCandidates(@Param("ownerId") Long ownerId, @Param("types") Set<MediaType> types,
                                             @Param("from") LocalDate from, @Param("to") LocalDate to,
                                             @Param("today") LocalDate today);
}
