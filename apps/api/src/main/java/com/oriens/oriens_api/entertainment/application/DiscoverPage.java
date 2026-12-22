package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CatalogItem;

import java.util.List;

/** One page of a source's discovery, in its own order; {@code hasMore} says whether the source has a next page. */
public record DiscoverPage(List<CatalogItem> items, boolean hasMore) {
    public DiscoverPage {
        items = List.copyOf(items);
    }
}
