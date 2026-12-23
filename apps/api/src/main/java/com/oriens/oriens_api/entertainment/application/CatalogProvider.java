package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Port to an external catalog source. An adapter lives in its own {@code adapter/<source>} package, exists as a bean
 * only when its credentials are configured, and never lets a provider DTO out. The property
 * {@code oriens.entertainment.providers.<type>=<id>} picks the adapter of each type (CatalogProviders).
 *
 * <p>A source failure (network, timeout, 429) is a {@link CatalogSourceException}; no method retries in a loop.
 */
public interface CatalogProvider {
    /** Stable adapter id, stored as {@code media_external_ref.provider}. */
    String id();

    /** Results in the source's own order, restricted to {@code types}. */
    List<CatalogItem> search(String query, Set<MediaType> types);

    /** Full item, or empty when the source does not know the reference. */
    Optional<CatalogItem> details(ExternalRef ref);

    /** Episodes of one season (series and anime). */
    List<EpisodeInfo> episodes(ExternalRef ref, int season);

    /** Releases between {@code from} and {@code to}, inclusive. */
    List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types);

    /** Where the item can be watched in Brazil; {@link WatchOptions#NONE} when nowhere, or when the source does not tell. */
    default WatchOptions watchOptions(ExternalRef ref) {
        return WatchOptions.NONE;
    }

    /** The works related to an item and its trailers; {@link RelatedContent#NONE} when the source does not tell. */
    default RelatedContent related(ExternalRef ref) {
        return RelatedContent.NONE;
    }

    /** The filters and orders this source discovers {@code type} with; empty when it cannot discover that type. */
    default Optional<DiscoverCapabilities> discovery(MediaType type) {
        return Optional.empty();
    }

    /**
     * One page of discovery in the source's order. CatalogDiscovery only calls it with a query that fits
     * {@link #discovery(MediaType)} for its type.
     */
    default DiscoverPage discover(DiscoverQuery query) {
        throw new UnsupportedOperationException(id() + " does not discover " + query.type());
    }
}
