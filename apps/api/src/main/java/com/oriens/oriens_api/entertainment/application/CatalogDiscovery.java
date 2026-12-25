package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Item;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Status;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

/**
 * Discovery: one type's source browsed by filters instead of a term. The filters a type offers are its adapter's
 * {@link DiscoverCapabilities}; a value outside them, out of range or off its step answers 400 before any call. A
 * page runs within 3 s and is cached for 1 h by adapter and the normalized query (full ranges dropped, the default
 * order filled in). A source without a key, failing or slow answers 503 with a message for the user, never retried.
 */
@Service
public class CatalogDiscovery {
    private static final Logger log = LoggerFactory.getLogger(CatalogDiscovery.class);
    static final Duration TIMEOUT = Duration.ofSeconds(3);
    static final Duration CACHE_TTL = Duration.ofHours(1);
    static final int PAGE_MAX = 50;
    static final BigDecimal RATING_MAX = BigDecimal.TEN;
    static final BigDecimal RATING_STEP = new BigDecimal("0.5");
    static final int RUNTIME_MAX = 240;
    static final int RUNTIME_STEP = 10;
    private static final Map<MediaType, String> LABELS = Map.of(MediaType.MOVIE, "Filmes", MediaType.SERIES, "Séries",
        MediaType.ANIME, "Animes", MediaType.GAME, "Jogos", MediaType.BOOK, "Livros");

    private record Key(String provider, DiscoverQuery query) {}

    private final CatalogProviders providers;
    private final Duration timeout;
    private final Cache<Key, DiscoverPage> cache;
    private final ExecutorService executor = RequestId.newVirtualThreadExecutor();

    @Autowired
    public CatalogDiscovery(CatalogProviders providers) {
        this(providers, TIMEOUT, Ticker.systemTicker());
    }

    CatalogDiscovery(CatalogProviders providers, Duration timeout, Ticker ticker) {
        this.providers = providers;
        this.timeout = timeout;
        this.cache = Caffeine.newBuilder().expireAfterWrite(CACHE_TTL).maximumSize(2_000).ticker(ticker).build();
    }

    /** {@code capabilities} is null when the type has no source that discovers it; {@code message} then says so. */
    @Schema(name = "EntertainmentDiscoverSource")
    public record Source(MediaType type, Status status, String message, DiscoverCapabilities capabilities) {}

    /** One page of discovery; each item carries the account's entry once {@link #withEntries} attaches it. */
    @Schema(name = "EntertainmentDiscoverResult")
    public record Result(MediaType type, int page, boolean hasMore, List<Item> items) {
        public List<ExternalRef> refs() {
            return items.stream().map(Item::ref).toList();
        }

        public Result withEntries(Map<ExternalRef, LibraryEntryView> entries) {
            return new Result(type, page, hasMore, items.stream().map(i -> i.withEntry(entries.get(i.ref()))).toList());
        }
    }

    /** Every type, in MediaType order, with what its source discovers. */
    public List<Source> sources() {
        return Arrays.stream(MediaType.values()).map(type -> capabilities(type)
            .map(c -> new Source(type, Status.OK, null, c))
            .orElseGet(() -> new Source(type, Status.UNAVAILABLE, unavailable(type), null))).toList();
    }

    public Result discover(DiscoverQuery requested) {
        if (requested.type() == null) throw invalid("type", "Escolha o tipo que quer descobrir.");
        MediaType type = requested.type();
        CatalogProvider provider = providers.forType(type).filter(p -> p.discovery(type).isPresent())
            .orElseThrow(() -> new WorkDomainException("TEMPORARILY_UNAVAILABLE", "type", unavailable(type)));
        DiscoverQuery query = checked(requested, provider.discovery(type).orElseThrow());
        DiscoverPage page = fetch(provider, query);
        List<Item> items = CatalogSearch.sanitized(page.items()).stream().filter(i -> i.type() == type).map(CatalogSearch::item).toList();
        // The source may page further than the API serves: the last page it serves has no next one.
        return new Result(type, query.page(), page.hasMore() && query.page() < PAGE_MAX, items);
    }

    private Optional<DiscoverCapabilities> capabilities(MediaType type) {
        return providers.forType(type).flatMap(p -> p.discovery(type));
    }

    private DiscoverPage fetch(CatalogProvider provider, DiscoverQuery query) {
        Key key = new Key(provider.id(), query);
        DiscoverPage cached = cache.getIfPresent(key);
        if (cached != null) return cached;
        try {
            DiscoverPage page = CompletableFuture.supplyAsync(() -> provider.discover(query), executor)
                .orTimeout(timeout.toMillis(), TimeUnit.MILLISECONDS).join();
            cache.put(key, page);
            return page;
        } catch (CompletionException | CancellationException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.warn("Catalog discovery failed provider={} failure={}", provider.id(), cause.getClass().getSimpleName());
            throw new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, unavailable(query.type()) + " Tente de novo.");
        }
    }

    /** The query as the source will see it, or 400 naming the first parameter the source cannot take. */
    static DiscoverQuery checked(DiscoverQuery q, DiscoverCapabilities can) {
        checkGenres(q, can);
        checkFilters(q, can);
        BigDecimal ratingMin = rating("ratingMin", q.ratingMin());
        BigDecimal ratingMax = rating("ratingMax", q.ratingMax());
        if (ratingMin != null && ratingMax != null && ratingMin.compareTo(ratingMax) > 0)
            throw invalid("ratingMin", "A nota mínima não pode passar da máxima.");
        Integer runtimeMin = runtime("runtimeMin", q.runtimeMin());
        Integer runtimeMax = runtime("runtimeMax", q.runtimeMax());
        if (runtimeMin != null && runtimeMax != null && runtimeMin > runtimeMax)
            throw invalid("runtimeMin", "A duração mínima não pode passar da máxima.");
        if (q.page() < 1 || q.page() > PAGE_MAX) throw invalid("page", "Escolha uma página de 1 a " + PAGE_MAX + ".");
        return new DiscoverQuery(q.type(), q.genres(), q.decade(), q.ageRatings(), q.platforms(),
            openAt(ratingMin, BigDecimal.ZERO), openAt(ratingMax, RATING_MAX), openAt(runtimeMin, 0), openAt(runtimeMax, RUNTIME_MAX),
            order(q, can), direction(q, can), q.page());
    }

    private static void checkGenres(DiscoverQuery q, DiscoverCapabilities can) {
        if (!q.genres().stream().allMatch(can::offers)) throw unsupported("genre");
        if (can.singleGenre() && q.genres().size() > 1) throw invalid("genre", "Escolha um só assunto.");
        if (can.genreRequired() && q.genres().isEmpty()) throw invalid("genre", "Escolha um assunto para descobrir.");
    }

    private static void checkFilters(DiscoverQuery q, DiscoverCapabilities can) {
        if (q.decade() != null && !can.decades()) throw unsupported("decade");
        if (!can.ageRatings().containsAll(q.ageRatings())) throw unsupported("ageRating");
        if (!can.platforms().containsAll(q.platforms())) throw unsupported("platform");
        if (!can.rating() && (q.ratingMin() != null || q.ratingMax() != null)) throw unsupported("ratingMin");
        if (!can.runtime() && (q.runtimeMin() != null || q.runtimeMax() != null)) throw unsupported("runtimeMin");
    }

    private static DiscoverQuery.Order order(DiscoverQuery q, DiscoverCapabilities can) {
        DiscoverQuery.Order order = q.order() == null ? can.defaultOrder() : q.order();
        if (!can.orders().contains(order)) throw unsupported("order");
        return order;
    }

    private static Sort.Direction direction(DiscoverQuery q, DiscoverCapabilities can) {
        Sort.Direction direction = q.direction() == null ? Sort.Direction.DESC : q.direction();
        if (!can.direction() && direction != Sort.Direction.DESC) throw unsupported("direction");
        return direction;
    }

    /** A bound at the end of its range does not filter: it is dropped, so it shares the cache entry of no bound. */
    private static <T extends Comparable<T>> T openAt(T value, T end) {
        return value == null || value.compareTo(end) == 0 ? null : value;
    }

    /** 0–10 in steps of 0.5, with one decimal so 6 and 6.0 share a cache entry. */
    private static BigDecimal rating(String field, BigDecimal value) {
        if (value == null) return null;
        boolean onStep = value.remainder(RATING_STEP).signum() == 0;
        if (value.signum() < 0 || value.compareTo(RATING_MAX) > 0 || !onStep)
            throw invalid(field, "Escolha uma nota de 0 a 10, de meio em meio ponto.");
        return value.setScale(1, RoundingMode.UNNECESSARY);
    }

    private static Integer runtime(String field, Integer value) {
        if (value == null) return null;
        if (value < 0 || value > RUNTIME_MAX || value % RUNTIME_STEP != 0)
            throw invalid(field, "Escolha uma duração de 0 a " + RUNTIME_MAX + " minutos, de " + RUNTIME_STEP + " em " + RUNTIME_STEP + ".");
        return value;
    }

    private static WorkDomainException unsupported(String field) {
        return invalid(field, "Este filtro não vale para a fonte do tipo escolhido.");
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private static String unavailable(MediaType type) {
        return LABELS.get(type) + " indisponíveis no momento.";
    }

    @PreDestroy
    void close() {
        executor.shutdownNow();
    }
}
