package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CollectionItem;
import com.oriens.oriens_api.entertainment.domain.LibraryEntry;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Every query carries the owner, on the item and on the entry it points to. */
public interface CollectionItemRepository extends JpaRepository<CollectionItem, Long> {
    Optional<CollectionItem> findByCollectionIdAndEntryIdAndUserId(Long collectionId, Long entryId, Long userId);

    /** The items of one collection, locked in id order so two writers always take them in the same order. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from CollectionItem i where i.collectionId = :collectionId and i.userId = :ownerId order by i.id")
    List<CollectionItem> lockOf(@Param("collectionId") Long collectionId, @Param("ownerId") Long ownerId);

    @Query("select coalesce(max(i.position), -1) from CollectionItem i where i.collectionId = :collectionId and i.userId = :ownerId")
    int lastPosition(@Param("collectionId") Long collectionId, @Param("ownerId") Long ownerId);

    /** The entries of one collection in its manual order. */
    @Query("""
        select e from CollectionItem i, LibraryEntry e
        where i.collectionId = :collectionId and i.userId = :ownerId and e.id = i.entryId and e.userId = :ownerId
        order by i.position, i.id
        """)
    List<LibraryEntry> entriesOf(@Param("collectionId") Long collectionId, @Param("ownerId") Long ownerId);

    @Query("select i.entryId from CollectionItem i where i.collectionId = :collectionId and i.userId = :ownerId")
    List<Long> entryIdsOf(@Param("collectionId") Long collectionId, @Param("ownerId") Long ownerId);

    record Tally(Long collectionId, MediaType type, long items, int firstPosition) {}

    /**
     * How many items of each media type every collection holds, and the position of the first one, counted in the
     * database for a whole page.
     */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.CollectionItemRepository$Tally(i.collectionId, m.type, count(i), min(i.position))
        from CollectionItem i, LibraryEntry e, MediaItem m
        where i.userId = :ownerId and i.collectionId in :collectionIds
          and e.id = i.entryId and e.userId = :ownerId and m.id = e.mediaItemId
        group by i.collectionId, m.type
        """)
    List<Tally> tallies(@Param("ownerId") Long ownerId, @Param("collectionIds") Collection<Long> collectionIds);

    record Cover(Long collectionId, int position, MediaItem item) {}

    /** The first {@code limit} items of every collection of a page, for the cover mosaic: bounded by collection, not by item. */
    @Query("""
        select new com.oriens.oriens_api.entertainment.application.CollectionItemRepository$Cover(i.collectionId, i.position, m)
        from CollectionItem i, LibraryEntry e, MediaItem m
        where i.userId = :ownerId and i.collectionId in :collectionIds
          and e.id = i.entryId and e.userId = :ownerId and m.id = e.mediaItemId
          and (select count(o) from CollectionItem o where o.collectionId = i.collectionId and o.position < i.position) < :limit
        order by i.collectionId, i.position
        """)
    List<Cover> covers(@Param("ownerId") Long ownerId, @Param("collectionIds") Collection<Long> collectionIds,
                       @Param("limit") long limit);
}
