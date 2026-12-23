package com.oriens.oriens_api.entertainment.domain;

import java.util.List;

/**
 * Where a title can be watched in Brazil. {@code url} is the source's own page with every offer, the only link a
 * source gives, or null; {@code offers} is empty when nothing is available there.
 */
public record WatchOptions(String url, List<WatchOffer> offers) {
    public static final WatchOptions NONE = new WatchOptions(null, List.of());

    public WatchOptions {
        offers = List.copyOf(offers);
    }
}
