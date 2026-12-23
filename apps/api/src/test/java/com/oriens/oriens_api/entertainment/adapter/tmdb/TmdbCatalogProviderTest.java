package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.*;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Task #225: the TMDB adapter against recorded responses (fixtures/tmdb), never the network. Today is 20/03/2026. */
@ExtendWith(OutputCaptureExtension.class)
class TmdbCatalogProviderTest {
    private static final String TOKEN = "synthetic-tmdb-read-token-0123456789";
    private static final String API = "https://api.themoviedb.org/3";
    private static final Clock TODAY = Clock.fixed(Instant.parse("2026-03-20T15:00:00Z"), ZoneOffset.UTC);
    private static final ExternalRef FRIEREN = new ExternalRef("tmdb", "tv:209867");

    private MockRestServiceServer server;
    private TmdbCatalogProvider tmdb;
    private AnimeSlices slices;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = TmdbConfiguration.client(TOKEN);
        server = MockRestServiceServer.bindTo(builder).build();
        slices = mock(AnimeSlices.class);
        tmdb = new TmdbCatalogProvider(builder.build(), slices, TODAY);
    }

    @Test
    void searchSendsTheBearerTokenOnlyInTheHeaderAndMapsMoviesAndSeriesWithoutPeople() {
        server.expect(requestTo(API + "/search/multi?query=frieren%20%26%20cia&language=pt-BR&include_adult=false&page=1"))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header("Authorization", "Bearer " + TOKEN))
            .andRespond(json("search-multi.json"));

        List<CatalogItem> found = tmdb.search("frieren & cia", Set.of(MediaType.MOVIE, MediaType.SERIES));

        server.verify();
        assertThat(found).extracting(CatalogItem::ref).containsExactly(new ExternalRef("tmdb", "movie:550"),
            new ExternalRef("tmdb", "tv:209867"), new ExternalRef("tmdb", "tv:999001"));
        CatalogItem movie = found.getFirst();
        assertThat(movie.type()).isEqualTo(MediaType.MOVIE);
        assertThat(movie.title()).isEqualTo("Clube da Luta");
        assertThat(movie.originalTitle()).isEqualTo("Fight Club");
        assertThat(movie.releaseYear()).isEqualTo(1999);
        assertThat(movie.externalRating()).isEqualByComparingTo("8.438");
        assertThat(movie.images()).isEqualTo(new ImageSet("https://image.tmdb.org/t/p/w342/r3pPehX4ik8NLYPpbDRAh0YRtMb.jpg",
            "https://image.tmdb.org/t/p/w780/r3pPehX4ik8NLYPpbDRAh0YRtMb.jpg", "https://image.tmdb.org/t/p/w1280/hZkgoQYus5vegHoetLkCJzb17zJ.jpg"));
        assertThat(found.get(1).type()).isEqualTo(MediaType.SERIES);
        assertThat(found.get(1).releaseDate()).isEqualTo(LocalDate.of(2023, 9, 29));
        CatalogItem unvoted = found.get(2);
        assertThat(unvoted.externalRating()).as("no votes is no rating").isNull();
        assertThat(unvoted.images()).as("a path that is not a TMDB image path is no image").isEqualTo(ImageSet.NONE);
        assertThat(unvoted.releaseDate()).isNull();
    }

    @Test
    void searchOfOneTypeUsesItsOwnEndpointAndOtherTypesAreNotServed() {
        server.expect(requestTo(API + "/search/movie?query=clube&language=pt-BR&include_adult=false&page=1"))
            .andRespond(json("search-movie.json"));

        assertThat(tmdb.search("clube", Set.of(MediaType.MOVIE))).extracting(CatalogItem::title).containsExactly("Clube da Luta");
        assertThat(tmdb.search("clube", Set.of(MediaType.GAME, MediaType.BOOK))).isEmpty();
        server.verify();
    }

    @Test
    void movieDetailsFallBackToEnglishForAnEmptySynopsisAndKeepThePortugueseTitle() {
        server.expect(requestTo(API + "/movie/550?language=pt-BR")).andRespond(json("movie-550-pt-BR.json"));
        server.expect(requestTo(API + "/movie/550?language=en-US")).andRespond(json("movie-550-en-US.json"));

        CatalogItem movie = tmdb.details(new ExternalRef("tmdb", "movie:550")).orElseThrow();

        server.verify();
        assertThat(movie.title()).isEqualTo("Clube da Luta");
        assertThat(movie.description()).startsWith("A ticking-time-bomb insomniac");
        assertThat(movie.genres()).containsExactly("Drama", "Thriller");
        assertThat(movie.runtimeMinutes()).isEqualTo(139);
        assertThat(movie.releaseDate()).isEqualTo(LocalDate.of(1999, 10, 15));
        assertThat(movie.seasons()).isEmpty();
        assertThat(movie.inProduction()).isFalse();
    }

    @Test
    void seriesDetailsReadTheCurrentSeasonsByEpisodeAndKeepTheProductionFlag() {
        server.expect(requestTo(API + "/tv/209867?language=pt-BR")).andRespond(json("tv-209867-pt-BR.json"));
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=season%2F0%2Cseason%2F2"))
            .andRespond(json("tv-209867-seasons-0-2.json"));

        CatalogItem series = tmdb.details(FRIEREN).orElseThrow();

        server.verify();
        assertThat(series.type()).isEqualTo(MediaType.SERIES);
        assertThat(series.title()).isEqualTo("Frieren e a Jornada para o Além");
        assertThat(series.inProduction()).isTrue();
        assertThat(series.runtimeMinutes()).as("no episode_run_time: the last aired episode's").isEqualTo(24);
        assertThat(series.genres()).containsExactly("Animação", "Sci-Fi & Fantasy");
        assertThat(series.seasons()).containsExactly(
            new SeasonInfo(0, 2, 2, null),
            new SeasonInfo(1, 28, 28, null),
            new SeasonInfo(2, 12, 8, LocalDate.of(2026, 3, 27)));
    }

    @Test
    void anEpisodeWithoutDateIsNotReleasedAndOneWithoutRuntimeHasNoDuration() {
        server.expect(requestTo(API + "/tv/209867/season/2?language=pt-BR")).andRespond(json("tv-209867-season-2.json"));

        List<EpisodeInfo> episodes = tmdb.episodes(FRIEREN, 2);

        server.verify();
        LocalDate today = LocalDate.of(2026, 3, 20);
        assertThat(episodes).hasSize(12);
        assertThat(episodes.get(0)).isEqualTo(new EpisodeInfo(2, 1, "Episódio 1", LocalDate.of(2026, 1, 23), 24));
        assertThat(episodes.get(6).runtimeMinutes()).as("a zero runtime is unknown").isNull();
        assertThat(episodes.get(7).runtimeMinutes()).as("no runtime adds no watched time").isNull();
        assertThat(episodes.get(7).releasedBy(today)).isTrue();
        assertThat(episodes.get(8).releasedBy(today)).as("airs on 27/03").isFalse();
        assertThat(episodes.get(9).airDate()).isNull();
        assertThat(episodes.get(9).title()).isNull();
        assertThat(episodes.get(9).releasedBy(today)).as("no air date is not released").isFalse();
        assertThat(SeasonInfo.of(2, 12, episodes, today)).isEqualTo(new SeasonInfo(2, 12, 8, LocalDate.of(2026, 3, 27)));
        assertThat(tmdb.episodes(new ExternalRef("tmdb", "movie:550"), 1)).as("movies have no episodes").isEmpty();
    }

    @Test
    void releasesArePopularPremieresOfThePeriodWithADate() {
        server.expect(requestTo(API + "/discover/movie?language=pt-BR&sort_by=popularity.desc&include_adult=false"
            + "&primary_release_date.gte=2026-03-01&primary_release_date.lte=2026-03-31&page=1")).andRespond(json("discover-movie.json"));
        server.expect(requestTo(API + "/discover/tv?language=pt-BR&sort_by=popularity.desc&include_adult=false"
            + "&first_air_date.gte=2026-03-01&first_air_date.lte=2026-03-31&page=1")).andRespond(json("discover-tv.json"));

        List<ReleaseInfo> releases = tmdb.releases(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31),
            Set.of(MediaType.MOVIE, MediaType.SERIES));

        server.verify();
        assertThat(releases).containsExactly(
            new ReleaseInfo(new ExternalRef("tmdb", "movie:1100001"), MediaType.MOVIE, "Estreia de Março",
                new ImageSet("https://image.tmdb.org/t/p/w342/m1.jpg", "https://image.tmdb.org/t/p/w780/m1.jpg",
                    "https://image.tmdb.org/t/p/w1280/b1.jpg"), LocalDate.of(2026, 3, 12), null, null),
            new ReleaseInfo(new ExternalRef("tmdb", "tv:2200001"), MediaType.SERIES, "Série Nova",
                new ImageSet("https://image.tmdb.org/t/p/w342/t1.jpg", "https://image.tmdb.org/t/p/w780/t1.jpg", null),
                LocalDate.of(2026, 3, 5), null, null));
        assertThat(tmdb.releases(LocalDate.of(2026, 3, 31), LocalDate.of(2026, 3, 1), Set.of(MediaType.MOVIE))).isEmpty();
    }

    @Test
    void animePremieresOnItsJapaneseSliceFirstEpisodeAndDoesNotLeakTheRawSeries() {
        String discover = API + "/discover/tv?language=pt-BR&sort_by=popularity.desc&include_adult=false&";
        server.expect(requestTo(discover + "first_air_date.gte=2026-03-01&first_air_date.lte=2026-03-31&page=1"))
            .andRespond(json("discover-tv.json"));
        server.expect(requestTo(discover + "air_date.gte=2026-03-01&air_date.lte=2026-03-31&page=1"))
            .andRespond(json("discover-tv.json"));
        server.expect(requestTo(API + "/tv/2200001?language=pt-BR&append_to_response=season%2F1"))
            .andRespond(withSuccess("""
                {"season/1":{"season_number":1,"poster_path":"/season.jpg","episodes":[
                  {"episode_number":1,"air_date":"2023-09-29"},
                  {"episode_number":28,"air_date":"2026-02-27"},
                  {"episode_number":29,"air_date":"2026-03-06"},
                  {"episode_number":30,"air_date":"2026-03-13"}]}}
                """, APPLICATION_JSON));
        when(slices.forSeries(org.mockito.ArgumentMatchers.anyCollection())).thenReturn(Map.of(2200001, List.of(
            new AnimeSeasonSlice("111", 2200001, 1, 0, 1), new AnimeSeasonSlice("222", 2200001, 1, 28, 2))));

        List<ReleaseInfo> releases = tmdb.releases(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31),
            Set.of(MediaType.SERIES, MediaType.ANIME));

        server.verify();
        assertThat(releases).containsExactly(new ReleaseInfo(new ExternalRef("tmdb", "anime:222"), MediaType.ANIME,
            "Série Nova — 2ª temporada", new ImageSet("https://image.tmdb.org/t/p/w342/season.jpg",
                "https://image.tmdb.org/t/p/w780/season.jpg", null), LocalDate.of(2026, 3, 6), null, null));
    }

    @Test
    void anUnknownItemIsEmptyAndForeignOrMalformedReferencesNeverReachTheSource() {
        server.expect(requestTo(API + "/movie/404?language=pt-BR")).andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThat(tmdb.details(new ExternalRef("tmdb", "movie:404"))).isEmpty();
        assertThat(tmdb.details(new ExternalRef("igdb", "movie:550"))).isEmpty();
        assertThat(tmdb.details(new ExternalRef("tmdb", "movie:550/../account"))).isEmpty();
        assertThat(tmdb.details(new ExternalRef("tmdb", "person:287"))).isEmpty();
        server.verify();
    }

    @Test
    void watchOptionsReadOnlyBrazilAndKeepEachKindApart() {
        server.expect(requestTo(API + "/movie/550/watch/providers")).andExpect(method(HttpMethod.GET))
            .andRespond(json("movie-550-watch-providers.json"));

        WatchOptions options = tmdb.watchOptions(new ExternalRef("tmdb", "movie:550"));

        server.verify();
        assertThat(options.url()).isEqualTo("https://www.themoviedb.org/movie/550-fight-club/watch?locale=BR");
        assertThat(options.offers()).containsExactly(
            new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("Amazon Prime Video", "Star Plus", "HBO Max", "Globoplay", "NOW", "Telecine Play")),
            new WatchOffer(WatchOffer.Kind.FREE, List.of("Libreflix")),
            new WatchOffer(WatchOffer.Kind.ADS, List.of("Pluto TV")),
            new WatchOffer(WatchOffer.Kind.RENT, List.of("Google Play Movies", "Amazon Video")),
            new WatchOffer(WatchOffer.Kind.BUY, List.of("Apple TV")));
    }

    @Test
    void aSeriesWithoutBrazilOrUnknownToTmdbHasNoWatchOptions() {
        server.expect(requestTo(API + "/tv/1399/watch/providers")).andRespond(json("tv-1399-watch-providers.json"));
        server.expect(requestTo(API + "/tv/209867/watch/providers")).andRespond(json("tv-209867-watch-providers.json"));
        server.expect(requestTo(API + "/tv/999001/watch/providers")).andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThat(tmdb.watchOptions(new ExternalRef("tmdb", "tv:1399")).offers())
            .containsExactly(new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("HBO Max", "NOW", "Oi Play")));
        assertThat(tmdb.watchOptions(FRIEREN)).as("offers in other countries only").isEqualTo(WatchOptions.NONE);
        assertThat(tmdb.watchOptions(new ExternalRef("tmdb", "tv:999001"))).isEqualTo(WatchOptions.NONE);
        assertThat(tmdb.watchOptions(new ExternalRef("igdb", "550"))).isEqualTo(WatchOptions.NONE);
        server.verify();
    }

    @Test
    void watchOptionsFailAsASourceFailure() {
        server.expect(requestTo(API + "/movie/550/watch/providers")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> tmdb.watchOptions(new ExternalRef("tmdb", "movie:550")))
            .isInstanceOf(CatalogSourceException.class).hasMessageContaining("429");
        server.verify();
    }

    @Test
    void rateLimitAndErrorsAreSourceFailuresWithoutTheToken(CapturedOutput output) {
        server.expect(requestTo(API + "/movie/550?language=pt-BR")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(requestTo(API + "/movie/550?language=pt-BR")).andRespond(withServerError());
        server.expect(requestTo(API + "/movie/550?language=pt-BR")).andRespond(withSuccess("{not json", APPLICATION_JSON));
        server.expect(requestTo(API + "/movie/550?language=pt-BR")).andRespond(withException(new IOException("connection reset")));
        ExternalRef ref = new ExternalRef("tmdb", "movie:550");

        assertThatThrownBy(() -> tmdb.details(ref)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("429");
        assertThatThrownBy(() -> tmdb.details(ref)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("500");
        assertThatThrownBy(() -> tmdb.details(ref)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("unreadable");
        assertThatThrownBy(() -> tmdb.details(ref)).isInstanceOf(CatalogSourceException.class)
            .satisfies(e -> assertThat(e.getMessage()).doesNotContain(TOKEN));

        server.verify();
        assertThat(output.getAll()).doesNotContain(TOKEN);
    }

    @Test
    void aSourceThatDoesNotAnswerWithinTheReadTimeoutFails() throws IOException {
        HttpServer stalled = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        CountDownLatch release = new CountDownLatch(1);
        stalled.createContext("/", exchange -> {
            try {
                release.await(10, TimeUnit.SECONDS);
                byte[] body = "{}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                exchange.close();
            }
        });
        stalled.start();
        try {
            TmdbCatalogProvider slow = new TmdbCatalogProvider(TmdbConfiguration.client(TOKEN)
                .baseUrl("http://127.0.0.1:" + stalled.getAddress().getPort() + "/3").build(), mock(AnimeSlices.class), TODAY);
            long started = System.nanoTime();

            assertThatThrownBy(() -> slow.details(new ExternalRef("tmdb", "movie:550"))).isInstanceOf(CatalogSourceException.class);

            Duration waited = Duration.ofNanos(System.nanoTime() - started);
            assertThat(waited).isBetween(TmdbConfiguration.READ_TIMEOUT.minusMillis(200), TmdbConfiguration.READ_TIMEOUT.plusSeconds(2));
        } finally {
            release.countDown();
            stalled.stop(0);
        }
    }

    private static org.springframework.test.web.client.ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/tmdb/" + fixture), APPLICATION_JSON);
    }
}
