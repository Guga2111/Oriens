package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverPage;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.AgeRating;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Decade;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Task #238: TMDB discovery against recorded responses (fixtures/tmdb), never the network. */
class TmdbDiscoveryTest {
    private static final String TOKEN = "synthetic-tmdb-read-token-0123456789";
    private static final String API = "https://api.themoviedb.org/3";

    private MockRestServiceServer server;
    private TmdbCatalogProvider tmdb;
    private AnimeSlices slices;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = TmdbConfiguration.client(TOKEN);
        server = MockRestServiceServer.bindTo(builder).build();
        slices = mock(AnimeSlices.class);
        tmdb = new TmdbCatalogProvider(builder.build(), slices, Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneOffset.UTC));
    }

    @Test
    void moviesFilterByEveryTmdbParameterAndSeriesHaveNoAgeRating() {
        DiscoverCapabilities movies = tmdb.discovery(MediaType.MOVIE).orElseThrow();
        assertThat(movies.genres()).extracting(DiscoverCapabilities.Genre::id).hasSize(18)
            .contains(MediaGenre.ROMANCE, MediaGenre.SCIENCE_FICTION).doesNotContain(MediaGenre.RPG);
        assertThat(movies.genres().getFirst()).isEqualTo(new DiscoverCapabilities.Genre(MediaGenre.ACTION, "Ação"));
        assertThat(movies.ageRatings()).containsExactly(AgeRating.values());
        assertThat(movies.rating()).isTrue();
        assertThat(movies.runtime()).isTrue();
        assertThat(movies.decades()).isTrue();
        assertThat(movies.platforms()).isEmpty();
        assertThat(movies.orders()).containsExactly(Order.POPULARITY, Order.RATING, Order.RELEASE, Order.TITLE);

        DiscoverCapabilities series = tmdb.discovery(MediaType.SERIES).orElseThrow();
        assertThat(series.ageRatings()).as("TMDB's series discover has no certification").isEmpty();
        assertThat(series.genres()).extracting(DiscoverCapabilities.Genre::id).doesNotContain(MediaGenre.ROMANCE);
        assertThat(tmdb.discovery(MediaType.ANIME).orElseThrow().genres()).extracting(DiscoverCapabilities.Genre::id)
            .doesNotContain(MediaGenre.ANIMATION);
        assertThat(tmdb.discovery(MediaType.GAME)).isEmpty();
        assertThat(tmdb.discovery(MediaType.BOOK)).isEmpty();
    }

    @Test
    void aMovieQueryBecomesOneDiscoverCallWithEncodedWhitelistedValues() {
        server.expect(requestTo(API + "/discover/movie?language=pt-BR&include_adult=false&sort_by=vote_average.desc&page=2"
                + "&with_genres=14%7C10749&certification_country=BR&certification=L%7C14"
                + "&primary_release_date.gte=2020-01-01&primary_release_date.lte=2029-12-31"
                + "&vote_average.gte=6.5&vote_average.lte=9.0&vote_count.gte=100&with_runtime.gte=60&with_runtime.lte=180"))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header("Authorization", "Bearer " + TOKEN))
            .andRespond(json("discover-movie-filtered.json"));

        DiscoverPage page = tmdb.discover(new DiscoverQuery(MediaType.MOVIE, Set.of(MediaGenre.ROMANCE, MediaGenre.FANTASY),
            Decade.DECADE_2020, Set.of(AgeRating.AGE_14, AgeRating.L), Set.of(), new BigDecimal("6.5"), new BigDecimal("9.0"),
            60, 180, Order.RATING, Sort.Direction.DESC, 2));

        server.verify();
        assertThat(page.hasMore()).as("page 2 of 3").isTrue();
        assertThat(page.items()).as("a result without title is dropped").singleElement().satisfies(movie -> {
            assertThat(movie.ref()).isEqualTo(new ExternalRef("tmdb", "movie:1100101"));
            assertThat(movie.type()).isEqualTo(MediaType.MOVIE);
            assertThat(movie.title()).isEqualTo("Vidas Passadas");
            assertThat(movie.releaseYear()).isEqualTo(2023);
            assertThat(movie.externalRating()).isEqualByComparingTo("7.6");
            assertThat(movie.images().cover()).isEqualTo("https://image.tmdb.org/t/p/w342/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg");
        });
    }

    @Test
    void earlierDecadesHaveOnlyAnUpperBoundAndTheDefaultQueryHasNoFilter() {
        server.expect(requestTo(API + "/discover/movie?language=pt-BR&include_adult=false&sort_by=title.asc&page=3"
            + "&primary_release_date.lte=1989-12-31")).andRespond(json("discover-movie-filtered.json"));
        server.expect(requestTo(API + "/discover/tv?language=pt-BR&include_adult=false&sort_by=popularity.desc&page=1"))
            .andRespond(json("discover-tv-japanese.json"));
        when(slices.forSeries(anyCollection())).thenReturn(Map.of());

        DiscoverPage last = tmdb.discover(query(MediaType.MOVIE, Decade.EARLIER, Order.TITLE, Sort.Direction.ASC, 3));
        DiscoverPage series = tmdb.discover(query(MediaType.SERIES, null, Order.POPULARITY, Sort.Direction.DESC, 1));

        server.verify();
        assertThat(last.hasMore()).as("page 3 of 3").isFalse();
        assertThat(series.items()).extracting(CatalogItem::ref)
            .containsExactly(new ExternalRef("tmdb", "tv:209867"), new ExternalRef("tmdb", "tv:2200101"));
    }

    @Test
    void animeIsTheJapaneseSeasonsOfTheSlicedSeriesAndSeriesLeaveThemOut() {
        String tv = API + "/discover/tv?language=pt-BR&include_adult=false&sort_by=first_air_date.desc&page=1";
        server.expect(requestTo(tv + "&with_original_language=ja&with_genres=16&first_air_date.gte=2020-01-01&first_air_date.lte=2029-12-31"))
            .andRespond(json("discover-tv-japanese.json"));
        server.expect(requestTo(tv + "&with_original_language=ja&with_genres=10759%7C10765"))
            .andRespond(json("discover-tv-japanese.json"));
        server.expect(requestTo(tv)).andRespond(json("discover-tv-japanese.json"));
        when(slices.forSeries(anyCollection())).thenReturn(Map.of(209867, List.of(
            new AnimeSeasonSlice("17617", 209867, 1, 0, 1), new AnimeSeasonSlice("18966", 209867, 1, 28, 2))));

        DiscoverPage anime = tmdb.discover(query(MediaType.ANIME, Decade.DECADE_2020, Order.RELEASE, Sort.Direction.DESC, 1));
        DiscoverPage byGenre = tmdb.discover(new DiscoverQuery(MediaType.ANIME, Set.of(MediaGenre.ACTION, MediaGenre.ADVENTURE,
            MediaGenre.FANTASY), null, Set.of(), Set.of(), null, null, null, null, Order.RELEASE, Sort.Direction.DESC, 1));
        DiscoverPage series = tmdb.discover(query(MediaType.SERIES, null, Order.RELEASE, Sort.Direction.DESC, 1));

        server.verify();
        assertThat(anime.hasMore()).as("TMDB stops at page 500 of its 900").isTrue();
        assertThat(anime.items()).extracting(CatalogItem::ref, CatalogItem::type, CatalogItem::title).containsExactly(
            org.assertj.core.groups.Tuple.tuple(new ExternalRef("tmdb", "anime:17617"), MediaType.ANIME, "Frieren e a Jornada para o Além — 1ª temporada"),
            org.assertj.core.groups.Tuple.tuple(new ExternalRef("tmdb", "anime:18966"), MediaType.ANIME, "Frieren e a Jornada para o Além — 2ª temporada"));
        assertThat(anime.items()).allSatisfy(i -> assertThat(i.externalRating()).isEqualByComparingTo("8.8"));
        assertThat(byGenre.items()).hasSize(2);
        assertThat(series.items()).as("the sliced series is anime, never a SERIES result").extracting(CatalogItem::ref)
            .containsExactly(new ExternalRef("tmdb", "tv:2200101"));
    }

    @Test
    void aRateLimitIsASourceFailureCalledOnce() {
        server.expect(org.springframework.test.web.client.ExpectedCount.once(),
                requestTo(API + "/discover/movie?language=pt-BR&include_adult=false&sort_by=popularity.desc&page=1"))
            .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> tmdb.discover(query(MediaType.MOVIE, null, Order.POPULARITY, Sort.Direction.DESC, 1)))
            .isInstanceOf(CatalogSourceException.class).hasMessage("TMDB rate limit (429)");
        server.verify();
    }

    private static DiscoverQuery query(MediaType type, Decade decade, Order order, Sort.Direction direction, int page) {
        return new DiscoverQuery(type, Set.of(), decade, Set.of(), Set.of(), null, null, null, null, order, direction, page);
    }

    private static ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/tmdb/" + fixture), APPLICATION_JSON);
    }
}
