package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.EpisodeSchedule;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Resolves an external reference into the canonical item: the server fetches the details from the type's source
 * (cached for 24 h) and creates or refreshes the snapshot. The client only names the reference. Idempotent by the
 * (provider, external_id) unique key. Opening an item whose snapshot is older than 7 days, or whose next air date
 * has passed, refreshes it first; when the source fails, the old snapshot stays readable and that item is not retried
 * on open for 15 minutes.
 */
@Service
@RequiredArgsConstructor
public class CatalogResolver {
    private static final Logger log = LoggerFactory.getLogger(CatalogResolver.class);
    static final Duration DETAILS_TTL = Duration.ofHours(24);
    static final Duration SNAPSHOT_MAX_AGE = Duration.ofDays(7);
    static final Duration REFRESH_BACKOFF = Duration.ofMinutes(15);
    /** A passed air date refreshes at most this often, since the source may still list that episode as the next one. */
    static final Duration OUTDATED_MIN_AGE = Duration.ofHours(6);

    private final CatalogProviders providers;
    private final MediaCatalog catalog;
    private final Clock clock;
    private final Cache<ExternalRef, CatalogItem> details =
        Caffeine.newBuilder().expireAfterWrite(DETAILS_TTL).maximumSize(5_000).build();
    private final Cache<ExternalRef, Boolean> failedRefreshes =
        Caffeine.newBuilder().expireAfterWrite(REFRESH_BACKOFF).maximumSize(5_000).build();

    public MediaItemView resolve(MediaType type, ExternalRef ref) {
        return resolve(type, ref, true);
    }

    /** Fetches the item from its source, past the details cache, and rewrites the snapshot. */
    public MediaItemView refresh(MediaType type, ExternalRef ref) {
        return resolve(type, ref, false);
    }

    private MediaItemView resolve(MediaType type, ExternalRef ref, boolean cached) {
        CatalogProvider provider = providers.forType(type).orElseThrow(() ->
            new WorkDomainException("TEMPORARILY_UNAVAILABLE", "type", "Este tipo de mídia está indisponível no momento."));
        if (!provider.id().equals(ref.provider())) throw missing();
        CatalogItem item = cached ? details.getIfPresent(ref) : null;
        if (item == null) {
            item = fetch(provider, ref);
            // Without its time to beat the item is incomplete: the next resolution asks the source again.
            if (item.timeToBeat() == null) details.invalidate(ref);
            else details.put(ref, item);
        }
        try {
            return catalog.upsert(ref, item);
        } catch (DataIntegrityViolationException raced) {
            // A concurrent first resolution created the reference: this attempt now refreshes that item.
            return catalog.upsert(ref, item);
        }
    }

    /**
     * Refreshes, outside any transaction, a snapshot fetched more than 7 days ago or one whose next air date has
     * passed (at most every 6 hours). Returns whether it was refreshed; a failing or unconfigured source leaves the
     * snapshot as it is, and the item waits 15 minutes before the next try.
     */
    public boolean refreshIfStale(MediaItemView media) {
        if (media.ref() == null || !stale(media) || failedRefreshes.getIfPresent(media.ref()) != null) return false;
        try {
            refresh(media.type(), media.ref());
            return true;
        } catch (WorkDomainException e) {
            failedRefreshes.put(media.ref(), Boolean.TRUE);
            log.warn("Catalog refresh skipped item={} code={}", media.id(), e.getCode());
            return false;
        }
    }

    private boolean stale(MediaItemView media) {
        Instant now = clock.instant();
        if (media.fetchedAt().isBefore(now.minus(SNAPSHOT_MAX_AGE))) return true;
        LocalDate today = LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
        return media.fetchedAt().isBefore(now.minus(OUTDATED_MIN_AGE))
            && EpisodeSchedule.of(media.seasons(), false, today).outdated();
    }

    private static CatalogItem fetch(CatalogProvider provider, ExternalRef ref) {
        CatalogItem found;
        try {
            found = provider.details(ref).orElseThrow(CatalogResolver::missing);
        } catch (WorkDomainException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("Catalog details failed provider={} failure={}", provider.id(), e.getClass().getSimpleName());
            throw unavailable();
        }
        CatalogItem clean = CatalogSanitizer.item(found);
        if (clean.title() == null || clean.type() == null) {
            log.warn("Catalog details incomplete provider={}", provider.id());
            throw unavailable();
        }
        return clean;
    }

    private static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Item não encontrado na fonte.");
    }

    private static WorkDomainException unavailable() {
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "A fonte deste item está indisponível no momento. Tente de novo.");
    }
}
