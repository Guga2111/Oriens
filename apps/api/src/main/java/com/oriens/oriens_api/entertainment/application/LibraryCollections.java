package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CollectionItem;
import com.oriens.oriens_api.entertainment.domain.MediaCollection;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;

import static java.util.stream.Collectors.toMap;

/**
 * Writes on collections. Item writes lock in a fixed order (account, collection, then its items in id order) and touch
 * the collection, so its version also guards the order. A collection never changes its entries: removing an item or a
 * whole collection leaves the entry, its cycles and its records as they were.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class LibraryCollections {
    private final CollectionRepository collections;
    private final CollectionItemRepository items;
    private final LibraryEntryRepository entries;
    private final CollectionViews views;
    private final EntityManager em;
    private final Clock clock;

    public CollectionView create(Long owner, String name, String description) {
        MediaCollection created = collections.saveAndFlush(new MediaCollection(owner, name, description, clock.instant()));
        return views.view(owner, created);
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long collectionId) {
        return collections.existsByIdAndUserId(collectionId, owner);
    }

    public CollectionView rename(Long owner, Long collectionId, long expectedVersion, String name, String description) {
        MediaCollection collection = collections.lockOwned(collectionId, owner).orElseThrow(CollectionViews::missing);
        checkVersion(collection, expectedVersion);
        collection.rename(name, description, clock.instant());
        collections.flush();
        return views.view(owner, collection);
    }

    public void delete(Long owner, Long collectionId, long expectedVersion) {
        MediaCollection collection = collections.lockOwned(collectionId, owner).orElseThrow(CollectionViews::missing);
        checkVersion(collection, expectedVersion);
        collections.delete(collection);
        collections.flush();
    }

    /** Idempotent: an entry already in the collection stays where it is. A new one goes to the end. */
    public CollectionView addItem(Long owner, Long collectionId, Long entryId) {
        MediaCollection collection = lock(owner, collectionId);
        if (!entries.existsByIdAndUserId(entryId, owner)) throw LibraryViews.missing();
        if (items.findByCollectionIdAndEntryIdAndUserId(collectionId, entryId, owner).isEmpty()) {
            Instant now = clock.instant();
            items.save(new CollectionItem(owner, collectionId, entryId, items.lastPosition(collectionId, owner) + 1, now));
            changed(collection, now);
        }
        return views.view(owner, collection);
    }

    public CollectionView.Detail removeItem(Long owner, Long collectionId, Long entryId) {
        MediaCollection collection = lock(owner, collectionId);
        CollectionItem item = items.findByCollectionIdAndEntryIdAndUserId(collectionId, entryId, owner)
            .orElseThrow(LibraryViews::missing);
        items.delete(item);
        changed(collection, clock.instant());
        return views.detail(owner, collection);
    }

    /** {@code entryIds} is the whole new order: every entry of the collection, each once. */
    public CollectionView.Detail reorder(Long owner, Long collectionId, long expectedVersion, List<Long> entryIds) {
        MediaCollection collection = lock(owner, collectionId);
        checkVersion(collection, expectedVersion);
        Map<Long, CollectionItem> current = items.lockOf(collectionId, owner).stream()
            .collect(toMap(CollectionItem::getEntryId, Function.identity()));
        if (entryIds.size() != current.size() || !current.keySet().equals(new HashSet<>(entryIds)))
            throw new WorkDomainException("INVALID_REQUEST", "entryIds", "Envie a nova ordem com todos os itens da coleção, cada um uma vez.");
        for (int position = 0; position < entryIds.size(); position++) current.get(entryIds.get(position)).moveTo(position);
        changed(collection, clock.instant());
        return views.detail(owner, collection);
    }

    /** The items changed: the collection's version moves even when nothing on its own row did. */
    private void changed(MediaCollection collection, Instant now) {
        collection.touch(now);
        em.lock(collection, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
    }

    /** Account first, then the collection: the order every item write takes. */
    private MediaCollection lock(Long owner, Long collectionId) {
        em.createNativeQuery("select id from users where id = :owner for no key update").setParameter("owner", owner).getResultList();
        return collections.lockOwned(collectionId, owner).orElseThrow(CollectionViews::missing);
    }

    private static void checkVersion(MediaCollection collection, long expected) {
        if (collection.getVersion() != expected)
            throw new WorkDomainException("VERSION_CONFLICT", "version", "A coleção mudou. Recarregue antes de salvar.");
    }
}
