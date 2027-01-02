package com.oriens.oriens_api.health.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.configuration.RequestId;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.*;

/**
 * Asks the external source for foods, on a thread of its own and without a transaction, and keeps the answer: the
 * products in the database and, for an hour, which ones each search found. A search waits up to 2 s; an answer that comes
 * later is kept for the next one. A failure is never kept.
 */
@Component
@Slf4j
class ExternalFoods {
    static final Duration WAIT = Duration.ofSeconds(2);
    static final Duration CACHE_TTL = Duration.ofHours(1);

    private final FoodCatalogProvider provider;
    private final FoodSnapshots snapshots;
    private final Duration wait;
    private final Cache<String, List<Long>> cache;
    private final Map<String, CompletableFuture<List<Long>>> running = new ConcurrentHashMap<>();
    private final ExecutorService executor = RequestId.newVirtualThreadExecutor();

    /** Without a provider, turned off in the configuration, every search is one that the source did not answer. */
    @Autowired
    ExternalFoods(ObjectProvider<FoodCatalogProvider> provider, FoodSnapshots snapshots) {
        this(provider.getIfAvailable(), snapshots, WAIT, Ticker.systemTicker());
    }

    ExternalFoods(FoodCatalogProvider provider, FoodSnapshots snapshots, Duration wait, Ticker ticker) {
        this.provider = provider;
        this.snapshots = snapshots;
        this.wait = wait;
        this.cache = Caffeine.newBuilder().expireAfterWrite(CACHE_TTL).maximumSize(1_000).ticker(ticker).build();
    }

    /** Starts the search. The same words asked at the same time make one call. */
    CompletableFuture<List<Long>> search(String query) {
        if (provider == null) return CompletableFuture.failedFuture(new FoodSourceException("The source is turned off"));
        String words = query.toLowerCase(Locale.ROOT);
        List<Long> kept = cache.getIfPresent(words);
        if (kept != null) return CompletableFuture.completedFuture(kept);
        // A copy, so the time limit of one search does not end the call that others share.
        return running.computeIfAbsent(words, unused -> CompletableFuture.supplyAsync(() -> ask(words), executor))
            .copy().orTimeout(wait.toMillis(), TimeUnit.MILLISECONDS);
    }

    /** The asynchronous cache of Caffeine would log a failure with its message, which may have the words. */
    private List<Long> ask(String words) {
        try {
            List<Long> found = snapshots.store(provider.search(words));
            cache.put(words, found);
            return found;
        } finally {
            running.remove(words);
        }
    }

    /** The ids of the products found, the best first, or empty when the source did not answer. What is logged never has the words. */
    Optional<List<Long>> await(CompletableFuture<List<Long>> search) {
        try {
            return Optional.of(search.join());
        } catch (CompletionException | CancellationException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.warn("The external food search failed: {}", cause instanceof FoodSourceException ? cause.getMessage() : cause.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    @PreDestroy
    void close() {
        executor.shutdownNow();
    }
}
