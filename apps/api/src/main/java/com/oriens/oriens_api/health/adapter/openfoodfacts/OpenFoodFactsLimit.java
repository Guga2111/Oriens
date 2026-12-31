package com.oriens.oriens_api.health.adapter.openfoodfacts;

import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.health.application.FoodSourceException;

import java.time.Duration;
import java.util.ArrayDeque;

/**
 * Open Food Facts blocks the address that calls too much, and all of Oriens is one address. At most 10 calls start in any
 * minute, the limit it publishes for searches, and after a failure none starts for a minute. A call over the limit is
 * refused at once: the person gets the local foods without waiting.
 */
final class OpenFoodFactsLimit {
    static final int PER_MINUTE = 10;
    static final long MINUTE = Duration.ofMinutes(1).toNanos();

    private final Ticker ticker;
    private final ArrayDeque<Long> starts = new ArrayDeque<>();
    private Long failedAt;

    OpenFoodFactsLimit(Ticker ticker) {
        this.ticker = ticker;
    }

    synchronized void start() {
        long now = ticker.read();
        if (failedAt != null && now - failedAt < MINUTE) throw new FoodSourceException("Open Food Facts failed less than a minute ago");
        while (!starts.isEmpty() && now - starts.peekFirst() >= MINUTE) starts.pollFirst();
        if (starts.size() == PER_MINUTE) throw new FoodSourceException("The limit of calls to Open Food Facts was reached on this side");
        starts.addLast(now);
    }

    synchronized void failed() {
        failedAt = ticker.read();
    }
}
