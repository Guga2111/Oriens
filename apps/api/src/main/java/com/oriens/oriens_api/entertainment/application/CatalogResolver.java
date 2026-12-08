package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.time.Duration;

/**
 * Resolves an external reference into the canonical item: the server fetches the details from the type's source
 * (cached for 24 h) and creates or refreshes the snapshot. The client only names the reference. Idempotent by the
 * (provider, external_id) unique key.
 */
@Service
@RequiredArgsConstructor
public class CatalogResolver {
    private static final Logger log = LoggerFactory.getLogger(CatalogResolver.class);
    static final Duration DETAILS_TTL = Duration.ofHours(24);

    private final CatalogProviders providers;
    private final MediaCatalog catalog;
    private final Cache<ExternalRef, CatalogItem> details =
        Caffeine.newBuilder().expireAfterWrite(DETAILS_TTL).maximumSize(5_000).build();

    public MediaItemView resolve(MediaType type, ExternalRef ref) {
        CatalogProvider provider = providers.forType(type).orElseThrow(() ->
            new WorkDomainException("TEMPORARILY_UNAVAILABLE", "type", "Este tipo de mídia está indisponível no momento."));
        if (!provider.id().equals(ref.provider())) throw missing();
        CatalogItem item = details.getIfPresent(ref);
        if (item == null) {
            item = fetch(provider, ref);
            details.put(ref, item);
        }
        try {
            return catalog.upsert(ref, item);
        } catch (DataIntegrityViolationException raced) {
            // A concurrent first resolution created the reference: this attempt now refreshes that item.
            return catalog.upsert(ref, item);
        }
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
