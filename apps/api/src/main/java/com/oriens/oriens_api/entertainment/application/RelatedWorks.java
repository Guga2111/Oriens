package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import io.swagger.v3.oas.annotations.media.Schema;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Franquia e trailers: the works related to a movie, series or anime of the library and its trailers, from the item's
 * source and cached for 24 h, never in the snapshot. The cache holds only public data: the account's entries are
 * attached to each answer, in one batch. It has a route of its own so the item page does not wait for it, and calls the
 * source outside any transaction. A source failure answers 503 and is not cached.
 */
@Service
public class RelatedWorks {
    private static final Logger log = LoggerFactory.getLogger(RelatedWorks.class);
    static final Duration RELATED_TTL = Duration.ofHours(24);

    private final LibraryEntryRepository entries;
    private final MediaItemRepository items;
    private final MediaExternalRefRepository refs;
    private final LibraryViews library;
    private final CatalogProviders providers;
    private final Cache<ExternalRef, RelatedContent> cache;

    @Autowired
    public RelatedWorks(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                        LibraryViews library, CatalogProviders providers) {
        this(entries, items, refs, library, providers, Ticker.systemTicker());
    }

    RelatedWorks(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                 LibraryViews library, CatalogProviders providers, Ticker ticker) {
        this.entries = entries;
        this.items = items;
        this.refs = refs;
        this.library = library;
        this.providers = providers;
        this.cache = Caffeine.newBuilder().expireAfterWrite(RELATED_TTL).maximumSize(5_000).ticker(ticker).build();
    }

    @Schema(name = "EntertainmentRelated")
    public record View(List<Work> works, List<Trailer> trailers) {}

    /** {@code current} marks the item the works are related to, listed in its place in the franchise. */
    @Schema(name = "EntertainmentRelatedWork")
    public record Work(RelatedWork.Relation relation, boolean current, CatalogSearchResult.Item item) {}

    public View of(Long owner, Long entryId) {
        LibraryEntry entry = entries.findByIdAndUserId(entryId, owner).orElseThrow(LibraryViews::missing);
        MediaItem item = items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
        if (item.getType() != MediaType.MOVIE && !LibraryViews.episodic(item))
            throw new WorkDomainException("WRONG_MEDIA_TYPE", null, "Só filmes, séries e animes têm franquia e trailers.");
        ExternalRef ref = refs.findFirstByItemIdOrderByIdAsc(item.getId())
            .map(r -> new ExternalRef(r.getProvider(), r.getExternalId())).orElseThrow(RelatedWorks::unavailable);
        CatalogProvider provider = providers.forType(item.getType())
            .filter(p -> p.id().equals(ref.provider())).orElseThrow(RelatedWorks::unavailable);
        RelatedContent found = fetch(provider, ref);
        Map<ExternalRef, LibraryEntryView> owned = library.byRefs(owner, found.works().stream().map(w -> w.item().ref()).toList());
        return new View(found.works().stream().map(w -> new Work(w.relation(), w.item().ref().equals(ref),
            CatalogSearch.item(w.item()).withEntry(owned.get(w.item().ref())))).toList(), found.trailers());
    }

    /** From the cache or the source. Only the adapter id and the failure type are logged. */
    RelatedContent fetch(CatalogProvider provider, ExternalRef ref) {
        RelatedContent cached = cache.getIfPresent(ref);
        if (cached != null) return cached;
        try {
            RelatedContent found = CatalogSanitizer.related(provider.related(ref));
            cache.put(ref, found);
            return found;
        } catch (CatalogSourceException e) {
            log.warn("Catalog related works failed provider={} failure={}", provider.id(), e.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static WorkDomainException unavailable() {
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "A fonte da franquia e dos trailers está indisponível no momento. Tente de novo.");
    }
}
