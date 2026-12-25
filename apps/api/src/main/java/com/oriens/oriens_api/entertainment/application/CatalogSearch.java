package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Group;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Item;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Status;
import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

/**
 * Unified search: the adapters of the requested types run in parallel, each bounded by a 3 s timeout. A failing or
 * slow source turns only its own groups into FAILED. Successful answers are cached for 1 h by adapter, types and the
 * normalized term (lower case, no accents, collapsed spaces).
 */
@Service
public class CatalogSearch {
    private static final Logger log = LoggerFactory.getLogger(CatalogSearch.class);
    static final Duration TIMEOUT = Duration.ofSeconds(3);
    static final Duration CACHE_TTL = Duration.ofHours(1);
    static final int QUERY_MIN = 2;
    static final int QUERY_MAX = 100;
    private static final Map<MediaType, String> LABELS = Map.of(MediaType.MOVIE, "Filmes", MediaType.SERIES, "Séries",
        MediaType.ANIME, "Animes", MediaType.GAME, "Jogos", MediaType.BOOK, "Livros");

    private record Key(String provider, Set<MediaType> types, String term) {}

    private final CatalogProviders providers;
    private final Duration timeout;
    private final Cache<Key, List<CatalogItem>> cache;
    private final ExecutorService executor = RequestId.newVirtualThreadExecutor();

    @Autowired
    public CatalogSearch(CatalogProviders providers) {
        this(providers, TIMEOUT, Ticker.systemTicker());
    }

    CatalogSearch(CatalogProviders providers, Duration timeout, Ticker ticker) {
        this.providers = providers;
        this.timeout = timeout;
        this.cache = Caffeine.newBuilder().expireAfterWrite(CACHE_TTL).maximumSize(2_000).ticker(ticker).build();
    }

    /** Fails with 400 for a term outside 2–100 characters and 503 when no requested type has a source. */
    public CatalogSearchResult search(String rawQuery, Set<MediaType> requestedTypes) {
        String query = rawQuery == null ? "" : rawQuery.strip().replaceAll("\\s+", " ");
        if (query.length() < QUERY_MIN || query.length() > QUERY_MAX)
            throw new WorkDomainException("INVALID_REQUEST", "q", "Digite de 2 a 100 caracteres para buscar.");
        EnumSet<MediaType> types = requestedTypes == null || requestedTypes.isEmpty()
            ? EnumSet.allOf(MediaType.class) : EnumSet.copyOf(requestedTypes);

        Map<CatalogProvider, EnumSet<MediaType>> calls = new LinkedHashMap<>();
        for (MediaType type : types)
            providers.forType(type).ifPresent(p -> calls.computeIfAbsent(p, k -> EnumSet.noneOf(MediaType.class)).add(type));
        if (calls.isEmpty())
            throw new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "A busca está indisponível no momento para os tipos escolhidos.");

        String term = normalize(query);
        Map<CatalogProvider, CompletableFuture<List<CatalogItem>>> pending = new LinkedHashMap<>();
        calls.forEach((provider, served) -> pending.put(provider, call(provider, served, query, term)));

        Map<MediaType, Group> groups = new EnumMap<>(MediaType.class);
        pending.forEach((provider, future) -> {
            List<CatalogItem> found = outcome(provider, future);
            for (MediaType type : calls.get(provider))
                groups.put(type, found == null ? new Group(type, Status.FAILED, unavailable(type), List.of())
                    : new Group(type, Status.OK, null, found.stream().filter(i -> i.type() == type).map(CatalogSearch::item).toList()));
        });
        for (MediaType type : types)
            groups.putIfAbsent(type, new Group(type, Status.UNAVAILABLE, unavailable(type), List.of()));
        return new CatalogSearchResult(List.copyOf(groups.values()));
    }

    private CompletableFuture<List<CatalogItem>> call(CatalogProvider provider, Set<MediaType> served, String query, String term) {
        Key key = new Key(provider.id(), Set.copyOf(served), term);
        List<CatalogItem> cached = cache.getIfPresent(key);
        if (cached != null) return CompletableFuture.completedFuture(cached);
        return CompletableFuture.supplyAsync(() -> sanitized(provider.search(query, Collections.unmodifiableSet(EnumSet.copyOf(served)))), executor)
            .orTimeout(timeout.toMillis(), TimeUnit.MILLISECONDS)
            .thenApply(items -> { cache.put(key, items); return items; });
    }

    /** The items, or null when the source failed or timed out. Only the adapter id and the failure type are logged. */
    private static List<CatalogItem> outcome(CatalogProvider provider, CompletableFuture<List<CatalogItem>> future) {
        try {
            return future.join();
        } catch (CompletionException | CancellationException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.warn("Catalog search failed provider={} failure={}", provider.id(), cause.getClass().getSimpleName());
            return null;
        }
    }

    static List<CatalogItem> sanitized(List<CatalogItem> items) {
        return items.stream().filter(i -> i != null && i.ref() != null && i.type() != null)
            .map(CatalogSanitizer::item).filter(i -> i.title() != null).toList();
    }

    static Item item(CatalogItem i) {
        return new Item(i.ref(), i.type(), i.title(), i.originalTitle(), i.releaseYear(), i.images(), i.authors(), i.sourceUrl(),
            i.externalRating(), null);
    }

    private static String unavailable(MediaType type) {
        return LABELS.get(type) + " indisponíveis no momento.";
    }

    static String normalize(String query) {
        String decomposed = Normalizer.normalize(query.toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}+", "").strip().replaceAll("\\s+", " ");
    }

    @PreDestroy
    void close() {
        executor.shutdownNow();
    }
}
