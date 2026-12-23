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

/**
 * Onde assistir: the streaming offers in Brazil of a movie, series or anime of the library, from the item's source
 * and cached for 24 h, never in the snapshot. It has a route of its own so the item page does not wait for it, and
 * runs outside any transaction. A source failure answers 503 and is not cached; a title without offers is an answer
 * like any other, with no offers.
 */
@Service
public class WhereToWatch {
    private static final Logger log = LoggerFactory.getLogger(WhereToWatch.class);
    static final Duration OFFERS_TTL = Duration.ofHours(24);

    private final LibraryEntryRepository entries;
    private final MediaItemRepository items;
    private final MediaExternalRefRepository refs;
    private final CatalogProviders providers;
    private final Cache<ExternalRef, WatchOptions> cache;

    @Autowired
    public WhereToWatch(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                        CatalogProviders providers) {
        this(entries, items, refs, providers, Ticker.systemTicker());
    }

    WhereToWatch(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                 CatalogProviders providers, Ticker ticker) {
        this.entries = entries;
        this.items = items;
        this.refs = refs;
        this.providers = providers;
        this.cache = Caffeine.newBuilder().expireAfterWrite(OFFERS_TTL).maximumSize(5_000).ticker(ticker).build();
    }

    /** {@code url} is the source's page with every offer; null when it gave none that is safe to link. */
    @Schema(name = "EntertainmentWatchProviders")
    public record View(@Schema(nullable = true) String url, List<WatchOffer> offers) {}

    public View of(Long owner, Long entryId) {
        LibraryEntry entry = entries.findByIdAndUserId(entryId, owner).orElseThrow(LibraryViews::missing);
        MediaItem item = items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
        if (item.getType() != MediaType.MOVIE && !LibraryViews.episodic(item))
            throw new WorkDomainException("WRONG_MEDIA_TYPE", null, "Só filmes, séries e animes têm onde assistir.");
        ExternalRef ref = refs.findFirstByItemIdOrderByIdAsc(item.getId())
            .map(r -> new ExternalRef(r.getProvider(), r.getExternalId())).orElseThrow(WhereToWatch::unavailable);
        CatalogProvider provider = providers.forType(item.getType())
            .filter(p -> p.id().equals(ref.provider())).orElseThrow(WhereToWatch::unavailable);
        WatchOptions options = fetch(provider, ref);
        return new View(options.url(), options.offers());
    }

    /** From the cache or one call to the source. Only the adapter id and the failure type are logged. */
    WatchOptions fetch(CatalogProvider provider, ExternalRef ref) {
        WatchOptions cached = cache.getIfPresent(ref);
        if (cached != null) return cached;
        try {
            WatchOptions found = CatalogSanitizer.watch(provider.watchOptions(ref));
            cache.put(ref, found);
            return found;
        } catch (CatalogSourceException e) {
            log.warn("Catalog watch providers failed provider={} failure={}", provider.id(), e.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static WorkDomainException unavailable() {
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "A fonte de onde assistir está indisponível no momento. Tente de novo.");
    }
}
