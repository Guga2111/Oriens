package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * Task #226: TMDB series cut into Japanese seasons by the anime-lists slices, against recorded responses
 * (fixtures/tmdb/anime-*, search-*-anime), never the network. The slices are the anime-lists entries of the spec,
 * keyed by AniDB id. Today is 20/03/2026.
 */
class TmdbAnimeSlicesTest {
    private static final String API = "https://api.themoviedb.org/3";
    private static final Clock TODAY = Clock.fixed(Instant.parse("2026-03-20T15:00:00Z"), ZoneOffset.UTC);
    /** Frieren T1 (MAL 52991) and T2 (MAL 59978): TMDB series 209867, season 1, offsets 0 and 28. */
    static final AnimeSeasonSlice FRIEREN_1 = new AnimeSeasonSlice("17617", 209867, 1, 0, 1);
    static final AnimeSeasonSlice FRIEREN_2 = new AnimeSeasonSlice("18886", 209867, 1, 28, 2);
    /** Jujutsu Kaisen T1 (MAL 40748), T2 (MAL 51009) in TMDB season 2, and T3 (MAL 57658) after episode 47 of season 1. */
    static final AnimeSeasonSlice JUJUTSU_1 = new AnimeSeasonSlice("15275", 95479, 1, 0, 1);
    static final AnimeSeasonSlice JUJUTSU_2 = new AnimeSeasonSlice("17196", 95479, 2, 0, 2);
    static final AnimeSeasonSlice JUJUTSU_3 = new AnimeSeasonSlice("18363", 95479, 1, 47, 3);
    private static final List<AnimeSeasonSlice> SLICES = List.of(FRIEREN_1, FRIEREN_2, JUJUTSU_1, JUJUTSU_2, JUJUTSU_3);

    private MockRestServiceServer server;
    private AnimeSlices slices;
    private TmdbCatalogProvider tmdb;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = TmdbConfiguration.client("synthetic-tmdb-read-token");
        server = MockRestServiceServer.bindTo(builder).build();
        slices = mock(AnimeSlices.class);
        when(slices.find(anyString())).thenAnswer(call -> SLICES.stream()
            .filter(s -> s.sourceKey().equals(call.getArgument(0))).findFirst());
        when(slices.forSeries(anyCollection())).thenAnswer(call -> {
            Collection<Integer> ids = call.getArgument(0);
            return SLICES.stream().filter(s -> ids.contains(s.tmdbTvId())).sorted(Comparator.comparingInt(AnimeSeasonSlice::tmdbSeason).thenComparingInt(AnimeSeasonSlice::episodeOffset))
                .collect(Collectors.groupingBy(AnimeSeasonSlice::tmdbTvId, LinkedHashMap::new, Collectors.toList()));
        });
        tmdb = new TmdbCatalogProvider(builder.build(), slices, TODAY);
    }

    @Test
    void aJapaneseSeasonIsWatchedWhereItsSeriesIs() {
        server.expect(requestTo(API + "/tv/209867/watch/providers")).andRespond(json("tv-1399-watch-providers.json"));

        assertThat(tmdb.watchOptions(ref(FRIEREN_2)).offers()).extracting(WatchOffer::kind).containsExactly(WatchOffer.Kind.SUBSCRIPTION);
        assertThat(tmdb.watchOptions(new ExternalRef("tmdb", "anime:1"))).as("no longer sliced").isEqualTo(WatchOptions.NONE);
        server.verify();
    }

    @Test
    void frierenFirstSeasonHasEpisodes1To28OfTmdbSeason1() {
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=season%2F1")).andRespond(json("anime-tv-209867-season-1.json"));

        CatalogItem first = tmdb.details(ref(FRIEREN_1)).orElseThrow();

        server.verify();
        assertThat(first.type()).isEqualTo(MediaType.ANIME);
        assertThat(first.ref()).isEqualTo(new ExternalRef("tmdb", "anime:17617"));
        assertThat(first.title()).isEqualTo("Frieren e a Jornada para o Além — 1ª temporada");
        assertThat(first.originalTitle()).isEqualTo("葬送のフリーレン");
        assertThat(first.description()).startsWith("A maga elfa Frieren");
        assertThat(first.seasons()).containsExactly(new SeasonInfo(1, 28, 28, null));
        assertThat(first.releaseDate()).isEqualTo(LocalDate.of(2023, 9, 29));
        assertThat(first.runtimeMinutes()).isEqualTo(24);
        assertThat(first.images()).as("the season poster, the series backdrop").isEqualTo(new ImageSet(
            "https://image.tmdb.org/t/p/w342/7Ex1fHqAfQwJrHaAy9rGxPDiBuS.jpg", "https://image.tmdb.org/t/p/w780/7Ex1fHqAfQwJrHaAy9rGxPDiBuS.jpg",
            "https://image.tmdb.org/t/p/w1280/96RT2A47UdzWlUfvIERFyBsLhL2.jpg"));
        assertThat(first.inProduction()).as("a later slice follows it").isFalse();
    }

    @Test
    void frierenSecondSeasonHasEpisodes1To10MappedToTmdbSeason1Episodes29To38() {
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=season%2F1")).andRespond(json("anime-tv-209867-season-1.json"));
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=season%2F1")).andRespond(json("anime-tv-209867-season-1.json"));

        CatalogItem second = tmdb.details(ref(FRIEREN_2)).orElseThrow();
        List<EpisodeInfo> episodes = tmdb.episodes(ref(FRIEREN_2), 1);

        server.verify();
        assertThat(second.title()).isEqualTo("Frieren e a Jornada para o Além — 2ª temporada");
        assertThat(second.seasons()).as("38 − 28 = 10, all aired by 20/03/2026").containsExactly(new SeasonInfo(1, 10, 10, null));
        assertThat(second.releaseDate()).isEqualTo(LocalDate.of(2026, 1, 16));
        assertThat(second.inProduction()).as("TMDB airs nothing next: the slice has ended and completes").isFalse();
        assertThat(episodes).extracting(EpisodeInfo::number).containsExactly(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
        assertThat(episodes).extracting(EpisodeInfo::title).as("episode N is TMDB S1E(28 + N)")
            .containsExactly("Episódio 29", "Episódio 30", "Episódio 31", "Episódio 32", "Episódio 33", "Episódio 34",
                "Episódio 35", "Episódio 36", "Episódio 37", "Episódio 38");
        assertThat(episodes.getFirst()).isEqualTo(new EpisodeInfo(1, 1, "Episódio 29", LocalDate.of(2026, 1, 16), 24));
        assertThat(episodes.getLast()).isEqualTo(new EpisodeInfo(1, 10, "Episódio 38", LocalDate.of(2026, 3, 20), null));
        assertThat(tmdb.episodes(ref(FRIEREN_2), 2)).as("a slice has only its own season 1").isEmpty();
    }

    @Test
    void jujutsuKaisenSecondSeasonIsTmdbSeries95479Season2() {
        server.expect(requestTo(API + "/tv/95479?language=pt-BR&append_to_response=season%2F2")).andRespond(json("anime-tv-95479-season-2.json"));

        CatalogItem second = tmdb.details(ref(JUJUTSU_2)).orElseThrow();

        server.verify();
        assertThat(second.title()).isEqualTo("Jujutsu Kaisen — 2ª temporada");
        assertThat(second.seasons()).containsExactly(new SeasonInfo(1, 23, 23, null));
        assertThat(second.releaseDate()).isEqualTo(LocalDate.of(2023, 7, 6));
        assertThat(second.images().cover()).isEqualTo("https://image.tmdb.org/t/p/w342/jjkS2poster.jpg");
        assertThat(second.inProduction()).as("TMDB's next episode is in season 1, not in this one").isFalse();
    }

    @Test
    void theAiringLastSliceOfASeasonAwaitsItsNextEpisode() {
        server.expect(requestTo(API + "/tv/95479?language=pt-BR&append_to_response=season%2F1")).andRespond(json("anime-tv-95479-season-1.json"));
        server.expect(requestTo(API + "/tv/95479?language=pt-BR&append_to_response=season%2F1")).andRespond(json("anime-tv-95479-season-1.json"));

        CatalogItem third = tmdb.details(ref(JUJUTSU_3)).orElseThrow();
        CatalogItem first = tmdb.details(ref(JUJUTSU_1)).orElseThrow();

        server.verify();
        assertThat(third.title()).isEqualTo("Jujutsu Kaisen — 3ª temporada");
        assertThat(third.seasons()).as("59 − 47 = 12; the 12th airs on 26/03").containsExactly(new SeasonInfo(1, 12, 11, LocalDate.of(2026, 3, 26)));
        assertThat(third.inProduction()).isTrue();
        assertThat(third.images().cover()).as("no season poster: the series'").isEqualTo("https://image.tmdb.org/t/p/w342/fHpKWq9ayzSk8nSwqRuaAUemRKh.jpg");
        assertThat(first.seasons()).as("up to the next slice's offset").containsExactly(new SeasonInfo(1, 47, 47, null));
        assertThat(first.inProduction()).isFalse();
    }

    @Test
    void aSlicedSeriesIsSearchedAsItsJapaneseSeasonsAndOnePieceWithoutSlicesStaysASeries() {
        server.expect(requestTo(API + "/search/tv?query=anime&language=pt-BR&include_adult=false&page=1")).andRespond(json("search-tv-anime.json"));
        server.expect(requestTo(API + "/search/tv?query=anime&language=pt-BR&include_adult=false&page=1")).andRespond(json("search-tv-anime.json"));
        server.expect(requestTo(API + "/search/tv?query=anime&language=pt-BR&include_adult=false&page=1")).andRespond(json("search-tv-anime.json"));

        List<CatalogItem> both = tmdb.search("anime", Set.of(MediaType.SERIES, MediaType.ANIME));
        List<CatalogItem> anime = tmdb.search("anime", Set.of(MediaType.ANIME));
        List<CatalogItem> series = tmdb.search("anime", Set.of(MediaType.SERIES));

        server.verify();
        assertThat(both).extracting(CatalogItem::ref, CatalogItem::type, CatalogItem::title).containsExactly(
            tuple(new ExternalRef("tmdb", "anime:17617"), MediaType.ANIME, "Frieren e a Jornada para o Além — 1ª temporada"),
            tuple(new ExternalRef("tmdb", "anime:18886"), MediaType.ANIME, "Frieren e a Jornada para o Além — 2ª temporada"),
            tuple(new ExternalRef("tmdb", "tv:37854"), MediaType.SERIES, "One Piece"),
            tuple(new ExternalRef("tmdb", "anime:15275"), MediaType.ANIME, "Jujutsu Kaisen — 1ª temporada"),
            tuple(new ExternalRef("tmdb", "anime:18363"), MediaType.ANIME, "Jujutsu Kaisen — 3ª temporada"),
            tuple(new ExternalRef("tmdb", "anime:17196"), MediaType.ANIME, "Jujutsu Kaisen — 2ª temporada"),
            tuple(new ExternalRef("tmdb", "tv:1399"), MediaType.SERIES, "Game of Thrones"));
        assertThat(both).as("a sliced series never appears as itself").extracting(CatalogItem::ref)
            .doesNotContain(new ExternalRef("tmdb", "tv:209867"), new ExternalRef("tmdb", "tv:95479"));
        assertThat(anime).allMatch(i -> i.type() == MediaType.ANIME).hasSize(5);
        assertThat(series).extracting(CatalogItem::ref).containsExactly(new ExternalRef("tmdb", "tv:37854"), new ExternalRef("tmdb", "tv:1399"));
        assertThat(both.getFirst().images().cover()).isEqualTo("https://image.tmdb.org/t/p/w342/dqZENchTd7lp5zht7BdlqM7RBhD.jpg");
        verify(slices, times(3)).forSeries(List.of(209867, 37854, 95479, 1399));
    }

    @Test
    void anAnimeMovieStaysAMovieInTheMultiSearch() {
        server.expect(requestTo(API + "/search/multi?query=ghibli&language=pt-BR&include_adult=false&page=1")).andRespond(json("search-multi-anime.json"));

        List<CatalogItem> found = tmdb.search("ghibli", Set.of(MediaType.MOVIE, MediaType.SERIES, MediaType.ANIME));

        server.verify();
        assertThat(found).extracting(CatalogItem::ref, CatalogItem::type).containsExactly(
            tuple(new ExternalRef("tmdb", "movie:128"), MediaType.MOVIE),
            tuple(new ExternalRef("tmdb", "anime:17617"), MediaType.ANIME),
            tuple(new ExternalRef("tmdb", "anime:18886"), MediaType.ANIME),
            tuple(new ExternalRef("tmdb", "tv:37854"), MediaType.SERIES));
    }

    @Test
    void aSliceAnimeListsNoLongerHasOrAnotherKindOfReferenceNeverReachesTheSource() {
        assertThat(tmdb.details(new ExternalRef("tmdb", "anime:99999"))).isEmpty();
        assertThat(tmdb.episodes(new ExternalRef("tmdb", "anime:99999"), 1)).isEmpty();
        assertThat(tmdb.details(new ExternalRef("tmdb", "anime:0"))).isEmpty();
        assertThat(tmdb.details(new ExternalRef("tmdb", "anime:17617:1"))).isEmpty();
        server.verify();
    }

    private static ExternalRef ref(AnimeSeasonSlice slice) {
        return new ExternalRef("tmdb", "anime:" + slice.sourceKey());
    }

    private static ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/tmdb/" + fixture), APPLICATION_JSON);
    }
}
