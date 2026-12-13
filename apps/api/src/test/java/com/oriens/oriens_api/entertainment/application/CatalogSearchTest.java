package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Ticker;
import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Group;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Status;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CatalogSearchTest {
    private final FakeCatalogProvider video = new FakeCatalogProvider("fake-video")
        .with(item("fake-video", "movie:1", MediaType.MOVIE, "Frieren: o filme"))
        .with(item("fake-video", "tv:2", MediaType.SERIES, "Frieren"))
        .with(item("fake-video", "movie:3", MediaType.MOVIE, "Outro filme"));
    private final FakeCatalogProvider games = new FakeCatalogProvider("fake-games")
        .with(item("fake-games", "10", MediaType.GAME, "Elden Ring"));
    private final AtomicLong nanos = new AtomicLong();
    private CatalogSearch search;

    private CatalogSearch search(Duration timeout) {
        var properties = new EntertainmentProperties(Map.of(MediaType.MOVIE, "fake-video", MediaType.SERIES, "fake-video",
            MediaType.GAME, "fake-games", MediaType.ANIME, "not-configured"));
        search = new CatalogSearch(new CatalogProviders(properties, List.of(video, games)), timeout, (Ticker) nanos::get);
        return search;
    }

    @AfterEach
    void close() { if (search != null) search.close(); }

    @Test
    void groupsByTypeInSourceOrderWithOneCallPerAdapter() {
        CatalogSearchResult result = search(Duration.ofSeconds(3)).search("frieren", Set.of(MediaType.MOVIE, MediaType.SERIES, MediaType.GAME));
        assertThat(result.groups()).extracting(Group::type).containsExactly(MediaType.MOVIE, MediaType.SERIES, MediaType.GAME);
        assertThat(result.groups().get(0).items()).extracting(CatalogSearchResult.Item::title).containsExactly("Frieren: o filme", "Outro filme");
        assertThat(result.groups().get(1).items()).extracting(CatalogSearchResult.Item::title).containsExactly("Frieren");
        assertThat(result.groups()).allMatch(g -> g.status() == Status.OK && g.message() == null);
        assertThat(video.searches).hasValue(1);
        assertThat(games.searches).hasValue(1);
    }

    @Test
    void aFailingSourceOnlyFailsItsOwnGroups() {
        games.failing(FakeCatalogProvider.down());
        CatalogSearchResult result = search(Duration.ofSeconds(3)).search("frieren", Set.of(MediaType.MOVIE, MediaType.GAME));
        assertThat(result.groups()).extracting(Group::type, Group::status)
            .containsExactly(org.assertj.core.groups.Tuple.tuple(MediaType.MOVIE, Status.OK),
                org.assertj.core.groups.Tuple.tuple(MediaType.GAME, Status.FAILED));
        assertThat(result.groups().get(0).items()).hasSize(2);
        assertThat(result.groups().get(1).message()).isEqualTo("Jogos indisponíveis no momento.");
    }

    @Test
    void aSlowSourceTimesOutWithoutHoldingTheOthers() {
        games.stalling(2_000);
        long start = System.nanoTime();
        CatalogSearchResult result = search(Duration.ofMillis(200)).search("frieren", Set.of(MediaType.MOVIE, MediaType.GAME));
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(1_500));
        assertThat(result.groups()).extracting(Group::status).containsExactly(Status.OK, Status.FAILED);
    }

    @Test
    void sourcesRunInParallel() {
        video.stalling(400);
        games.stalling(400);
        long start = System.nanoTime();
        search(Duration.ofSeconds(3)).search("frieren", Set.of(MediaType.MOVIE, MediaType.GAME));
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(750));
    }

    @Test
    void theDefaultTimeoutIsThreeSecondsAndTheCacheLastsOneHour() {
        assertThat(CatalogSearch.TIMEOUT).isEqualTo(Duration.ofSeconds(3));
        assertThat(CatalogSearch.CACHE_TTL).isEqualTo(Duration.ofHours(1));
        assertThat(CatalogResolver.DETAILS_TTL).isEqualTo(Duration.ofHours(24));
    }

    @Test
    void unconfiguredTypesAreUnavailableAndTheRestAnswers() {
        CatalogSearchResult result = search(Duration.ofSeconds(3)).search("frieren", null);
        assertThat(result.groups()).extracting(Group::type).containsExactly(MediaType.values());
        assertThat(result.groups()).filteredOn(g -> g.status() == Status.UNAVAILABLE).extracting(Group::type)
            .containsExactly(MediaType.ANIME, MediaType.BOOK);
        assertThat(result.groups().get(4).message()).isEqualTo("Livros indisponíveis no momento.");
    }

    @Test
    void onlyUnconfiguredTypesAnswer503() {
        assertThatThrownBy(() -> search(Duration.ofSeconds(3)).search("frieren", EnumSet.of(MediaType.BOOK, MediaType.ANIME)))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
    }

    @Test
    void repeatedSearchWithinOneHourUsesTheCacheByNormalizedTerm() {
        CatalogSearch search = search(Duration.ofSeconds(3));
        search.search("  Pokémon   Azul ", Set.of(MediaType.GAME));
        search.search("pokemon azul", Set.of(MediaType.GAME));
        search.search("POKEMON AZUL", Set.of(MediaType.GAME));
        assertThat(games.searches).hasValue(1);

        nanos.addAndGet(Duration.ofMinutes(61).toNanos());
        search.search("pokemon azul", Set.of(MediaType.GAME));
        assertThat(games.searches).as("expired after 1 h").hasValue(2);
    }

    @Test
    void failuresAreNotCached() {
        CatalogSearch search = search(Duration.ofSeconds(3));
        games.failing(FakeCatalogProvider.down());
        search.search("elden", Set.of(MediaType.GAME));
        games.failing(null);
        assertThat(search.search("elden", Set.of(MediaType.GAME)).groups().get(0).status()).isEqualTo(Status.OK);
        assertThat(games.searches).hasValue(2);
    }

    @Test
    void resultsLeaveWithImagesOnAllowedHostsOnly() {
        games.reset();
        games.with(item("fake-games", "11", MediaType.GAME, "Hades",
            i -> new com.oriens.oriens_api.entertainment.domain.CatalogItem(i.ref(), i.type(), i.title(), null, null, null, null,
                new ImageSet("https://images.igdb.com/igdb/image/upload/t_cover_big/a.jpg", "https://evil.example/a.jpg", "http://images.igdb.com/b.jpg"),
                null, null, null, null, null, null, null, null, false, null, null)));
        var found = search(Duration.ofSeconds(3)).search("hades", Set.of(MediaType.GAME)).groups().get(0).items().get(0);
        assertThat(found.images()).isEqualTo(new ImageSet("https://images.igdb.com/igdb/image/upload/t_cover_big/a.jpg", null, null));
    }

    @Test
    void rejectsTermsOutsideTwoToOneHundredCharacters() {
        CatalogSearch search = search(Duration.ofSeconds(3));
        for (String q : new String[]{null, "", " a ", "x".repeat(101)})
            assertThatThrownBy(() -> search.search(q, null))
                .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("INVALID_REQUEST"));
        assertThat(video.searches).hasValue(0);
    }

    @Test
    void normalizesCaseAccentsAndSpaces() {
        assertThat(CatalogSearch.normalize("  Ação   e  ROMANCE ")).isEqualTo("acao e romance");
    }
}
