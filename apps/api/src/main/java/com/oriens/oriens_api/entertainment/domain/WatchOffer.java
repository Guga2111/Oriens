package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** The services that offer a title one way, by the source's names and in its order. */
@Schema(name = "EntertainmentWatchOffer")
public record WatchOffer(Kind kind, List<String> providers) {
    /**
     * How a title is offered, in the order it is shown. FREE and ADS (free with ads) are kinds of their own: neither
     * is a subscription.
     */
    @Schema(name = "EntertainmentWatchOfferKind")
    public enum Kind { SUBSCRIPTION, FREE, ADS, RENT, BUY }

    public WatchOffer {
        providers = List.copyOf(providers);
    }
}
