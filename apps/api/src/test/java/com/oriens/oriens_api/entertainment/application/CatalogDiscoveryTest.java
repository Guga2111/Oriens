package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Status;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.AgeRating;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Decade;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Platform;
import com.oriens.oriens_api.entertainment.domain.MediaGenre;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Task #238: discovery checks every filter against the source's capabilities, caches by the normalized query, fails as 503. */
class CatalogDiscoveryTest {
    private static final DiscoverCapabilities MOVIES = new DiscoverCapabilities(
        DiscoverCapabilities.genres(List.of(MediaGenre.ACTION, MediaGenre.FANTASY)), false, false, true,
        List.of(AgeRating.values()), List.of(), true, true, List.of(Order.POPULARITY, Order.RATING), true);
    private static final DiscoverCapabilities BOOKS = new DiscoverCapabilities(
        DiscoverCapabilities.genres(List.of(MediaGenre.FANTASY, MediaGenre.POETRY)), true, true, false, List.of(), List.of(),
        false, false, List.of(Order.RELEVANCE, Order.RELEASE), false);

    private final FakeCatalogProvider video = new FakeCatalogProvider("fake-video")
        .with(item("fake-video", "movie:1", MediaType.MOVIE, "Duna"))
        .with(item("fake-video", "tv:2", MediaType.SERIES, "Ruptura"))
        .discovering(MediaType.MOVIE, MOVIES);
    private final FakeCatalogProvider books = new FakeCatalogProvider("fake-books")
        .with(item("fake-books", "b1", MediaType.BOOK, "Torto Arado"))
        .discovering(MediaType.BOOK, BOOKS);
    private final AtomicLong nanos = new AtomicLong();
    private CatalogDiscovery discovery;

    private CatalogDiscovery discovery(Duration timeout) {
        var properties = new EntertainmentProperties(Map.of(MediaType.MOVIE, "fake-video", MediaType.SERIES, "fake-video",
            MediaType.BOOK, "fake-books", MediaType.GAME, "not-configured"));
        discovery = new CatalogDiscovery(new CatalogProviders(properties, List.of(video, books)), timeout, (Ticker) nanos::get);
        return discovery;
    }

    @AfterEach
    void close() { if (discovery != null) discovery.close(); }

    @Test
    void sourcesListEveryTypeWithItsCapabilitiesOrWhyItCannotDiscover() {
        List<CatalogDiscovery.Source> sources = discovery(Duration.ofSeconds(3)).sources();

        assertThat(sources).extracting(CatalogDiscovery.Source::type).containsExactly(MediaType.values());
        assertThat(sources.get(0)).isEqualTo(new CatalogDiscovery.Source(MediaType.MOVIE, Status.OK, null, MOVIES));
        assertThat(sources.get(1)).as("the series source does not discover series")
            .isEqualTo(new CatalogDiscovery.Source(MediaType.SERIES, Status.UNAVAILABLE, "Séries indisponíveis no momento.", null));
        assertThat(sources.get(3)).as("the games adapter has no key")
            .isEqualTo(new CatalogDiscovery.Source(MediaType.GAME, Status.UNAVAILABLE, "Jogos indisponíveis no momento.", null));
        assertThat(sources.get(4).capabilities()).isEqualTo(BOOKS);
    }

    @Test
    void theDefaultOrderIsFilledInAndFullRangesAreDropped() {
        CatalogDiscovery.Result result = discovery(Duration.ofSeconds(3)).discover(new DiscoverQuery(MediaType.MOVIE,
            Set.of(MediaGenre.FANTASY), Decade.DECADE_2020, Set.of(AgeRating.L), null, BigDecimal.ZERO, BigDecimal.TEN, 0, 240,
            null, null, 1));

        assertThat(result.items()).extracting(CatalogSearchResult.Item::title).as("only the requested type").containsExactly("Duna");
        assertThat(result.page()).isEqualTo(1);
        assertThat(video.discovered).singleElement().isEqualTo(new DiscoverQuery(MediaType.MOVIE, Set.of(MediaGenre.FANTASY),
            Decade.DECADE_2020, Set.of(AgeRating.L), Set.of(), null, null, null, null, Order.POPULARITY, Sort.Direction.DESC, 1));
    }

    @Test
    void theSameFiltersInAnotherOrderOrScaleShareOneCacheEntryForAnHour() {
        CatalogDiscovery d = discovery(Duration.ofSeconds(3));
        d.discover(movies(Set.of(MediaGenre.ACTION, MediaGenre.FANTASY), new BigDecimal("6"), 120));
        d.discover(movies(Set.of(MediaGenre.FANTASY, MediaGenre.ACTION), new BigDecimal("6.0"), 120));
        assertThat(video.discoverCalls).as("same filters, same entry").hasValue(1);

        d.discover(movies(Set.of(MediaGenre.FANTASY), new BigDecimal("6.0"), 120));
        assertThat(video.discoverCalls).as("other filters, other entry").hasValue(2);

        nanos.addAndGet(Duration.ofHours(1).plusSeconds(1).toNanos());
        d.discover(movies(Set.of(MediaGenre.ACTION, MediaGenre.FANTASY), new BigDecimal("6"), 120));
        assertThat(video.discoverCalls).as("expired after 1 h").hasValue(3);
    }

    @Test
    void theLastPageServedHasNoNextOneEvenWhenTheSourceGoesOn() {
        video.discoverHasMore = true;
        CatalogDiscovery d = discovery(Duration.ofSeconds(3));
        assertThat(d.discover(page(CatalogDiscovery.PAGE_MAX - 1)).hasMore()).isTrue();
        assertThat(d.discover(page(CatalogDiscovery.PAGE_MAX)).hasMore()).isFalse();
    }

    @ParameterizedTest(name = "{0}")
    @CsvSource({
        "platform on a movie source, platform",
        "rating on books, ratingMin",
        "runtime on books, runtimeMin",
        "decade on books, decade",
        "age rating on books, ageRating",
        "a genre books do not offer, genre",
        "two subjects, genre",
        "no subject, genre",
        "an order books do not offer, order",
        "ascending on books, direction",
    })
    void aFilterTheSourceDoesNotTakeIs400BeforeAnyCall(String scenario, String field) {
        DiscoverQuery query = switch (scenario) {
            case "platform on a movie source" -> new DiscoverQuery(MediaType.MOVIE, null, null, null, Set.of(Platform.PC), null, null, null, null, null, null, 1);
            case "rating on books" -> book(Set.of(MediaGenre.FANTASY), null, new BigDecimal("5"), null, null, null);
            case "runtime on books" -> book(Set.of(MediaGenre.FANTASY), null, null, 60, null, null);
            case "decade on books" -> book(Set.of(MediaGenre.FANTASY), Decade.DECADE_1990, null, null, null, null);
            case "age rating on books" -> new DiscoverQuery(MediaType.BOOK, Set.of(MediaGenre.FANTASY), null, Set.of(AgeRating.L), null, null, null, null, null, null, null, 1);
            case "a genre books do not offer" -> book(Set.of(MediaGenre.ACTION), null, null, null, null, null);
            case "two subjects" -> book(Set.of(MediaGenre.FANTASY, MediaGenre.POETRY), null, null, null, null, null);
            case "no subject" -> book(Set.of(), null, null, null, null, null);
            case "an order books do not offer" -> book(Set.of(MediaGenre.FANTASY), null, null, null, Order.POPULARITY, null);
            default -> book(Set.of(MediaGenre.FANTASY), null, null, null, null, Sort.Direction.ASC);
        };

        assertThatThrownBy(() -> discovery(Duration.ofSeconds(3)).discover(query)).isInstanceOfSatisfying(WorkDomainException.class,
            e -> {
                assertThat(e.getCode()).isEqualTo("INVALID_REQUEST");
                assertThat(e.getField()).isEqualTo(field);
            });
        assertThat(video.discoverCalls).hasValue(0);
        assertThat(books.discoverCalls).hasValue(0);
    }

    @ParameterizedTest(name = "rating {0}–{1}, runtime {2}–{3}, page {4} → {5}")
    @CsvSource(nullValues = "-", value = {
        "-1, -, -, -, 1, ratingMin",
        "10.5, -, -, -, 1, ratingMin",
        "6.3, -, -, -, 1, ratingMin",
        "8, 7, -, -, 1, ratingMin",
        "-, -, -10, -, 1, runtimeMin",
        "-, -, -, 250, 1, runtimeMax",
        "-, -, 15, -, 1, runtimeMin",
        "-, -, 120, 60, 1, runtimeMin",
        "-, -, -, -, 0, page",
        "-, -, -, -, 51, page",
    })
    void rangesStepsAndPagesAreBoundedAtTheBorder(BigDecimal ratingMin, BigDecimal ratingMax, Integer runtimeMin,
                                                  Integer runtimeMax, int page, String field) {
        DiscoverQuery query = new DiscoverQuery(MediaType.MOVIE, null, null, null, null, ratingMin, ratingMax, runtimeMin,
            runtimeMax, null, null, page);

        assertThatThrownBy(() -> discovery(Duration.ofSeconds(3)).discover(query))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getField()).isEqualTo(field));
        assertThat(video.discoverCalls).hasValue(0);
    }

    @Test
    void aTypeWithoutASourceIs503WithoutAnyCall() {
        assertThatThrownBy(() -> discovery(Duration.ofSeconds(3)).discover(new DiscoverQuery(MediaType.GAME, null, null, null,
            null, null, null, null, null, null, null, 1)))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> {
                assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE");
                assertThat(e.getMessage()).isEqualTo("Jogos indisponíveis no momento.");
            });
    }

    @Test
    void aFailingOrSlowSourceIs503CalledOnceAndNeverCached() {
        video.failing(FakeCatalogProvider.down());
        CatalogDiscovery d = discovery(Duration.ofSeconds(3));
        assertThatThrownBy(() -> d.discover(movies(Set.of(), null, null))).isInstanceOfSatisfying(WorkDomainException.class, e -> {
            assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE");
            assertThat(e.getMessage()).isEqualTo("Filmes indisponíveis no momento. Tente de novo.");
        });
        assertThat(video.discoverCalls).as("no retry loop").hasValue(1);

        video.failing(null);
        d.discover(movies(Set.of(), null, null));
        assertThat(video.discoverCalls).as("the failure was not cached").hasValue(2);

        CatalogDiscovery slow = discovery(Duration.ofMillis(50));
        video.stalling(500);
        assertThatThrownBy(() -> slow.discover(movies(Set.of(MediaGenre.ACTION), null, null)))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
    }

    private static DiscoverQuery page(int page) {
        return new DiscoverQuery(MediaType.MOVIE, Set.of(), null, null, null, null, null, null, null, null, null, page);
    }

    private static DiscoverQuery movies(Set<MediaGenre> genres, BigDecimal ratingMin, Integer runtimeMax) {
        return new DiscoverQuery(MediaType.MOVIE, genres, null, null, null, ratingMin, null, null, runtimeMax, null, null, 1);
    }

    private static DiscoverQuery book(Set<MediaGenre> genres, Decade decade, BigDecimal ratingMin, Integer runtimeMin,
                                      Order order, Sort.Direction direction) {
        return new DiscoverQuery(MediaType.BOOK, genres, decade, null, null, ratingMin, null, runtimeMin, null, order, direction, 1);
    }
}
