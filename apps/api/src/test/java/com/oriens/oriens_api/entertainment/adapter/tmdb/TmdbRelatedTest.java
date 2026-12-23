package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entertainment.domain.RelatedWork.Relation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

import static com.oriens.oriens_api.entertainment.adapter.tmdb.TmdbAnimeSlicesTest.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Task #242: franchise, neighbouring seasons, anime movies, recommendations and trailers from fixtures, never the network. */
class TmdbRelatedTest {
    private static final String API = "https://api.themoviedb.org/3";
    private static final String VIDEOS = "&include_video_language=pt%2Cen%2Cja";
    private static final ExternalRef DUNE_2 = new ExternalRef("tmdb", "movie:693134");
    private static final List<AnimeSeasonSlice> SLICES = List.of(FRIEREN_1, FRIEREN_2, JUJUTSU_1, JUJUTSU_3, JUJUTSU_2);

    private MockRestServiceServer server;
    private AnimeSlices slices;
    private TmdbCatalogProvider tmdb;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = TmdbConfiguration.client("synthetic-tmdb-read-token");
        server = MockRestServiceServer.bindTo(builder).ignoreExpectOrder(true).build();
        slices = mock(AnimeSlices.class);
        when(slices.find(anyString())).thenAnswer(call -> SLICES.stream().filter(s -> s.sourceKey().equals(call.getArgument(0))).findFirst());
        when(slices.forSeries(anyCollection())).thenAnswer(call -> {
            Collection<Integer> ids = call.getArgument(0);
            return SLICES.stream().filter(s -> ids.contains(s.tmdbTvId())).collect(Collectors.groupingBy(AnimeSeasonSlice::tmdbTvId));
        });
        tmdb = new TmdbCatalogProvider(builder.build(), slices, Clock.fixed(Instant.parse("2026-03-20T15:00:00Z"), ZoneOffset.UTC));
    }

    @Test
    void aMovieListsItsWholeCollectionInReleaseOrderWithItselfAndTheUndatedPartLast() {
        dune2("movie-693134-related.json");
        server.expect(requestTo(API + "/collection/726871?language=pt-BR")).andRespond(json("collection-726871.json"));

        RelatedContent found = tmdb.related(DUNE_2);

        server.verify();
        assertThat(found.works()).extracting(RelatedWork::relation).containsOnly(Relation.FRANCHISE);
        assertThat(found.works()).extracting(w -> w.item().ref().externalId(), w -> w.item().title(), w -> w.item().releaseYear())
            .containsExactly(tuple("movie:438631", "Duna", 2021), tuple("movie:693134", "Duna: Parte Dois", 2024),
                tuple("movie:1170608", "Duna: Parte Três", null));
        assertThat(found.works().getLast().item().images()).as("an http address is not a TMDB image path").isEqualTo(ImageSet.NONE);
    }

    @Test
    void trailersAreYouTubePagesInPortugueseFirstAndUnknownSitesKindsLanguagesAndIdsAreLeftOut() {
        dune2("movie-693134-related.json");
        server.expect(requestTo(API + "/collection/726871?language=pt-BR")).andRespond(withStatus(HttpStatus.NOT_FOUND));

        RelatedContent found = tmdb.related(DUNE_2);

        server.verify();
        assertThat(found.works()).as("a collection TMDB no longer has").isEmpty();
        assertThat(found.trailers()).containsExactly(
            new Trailer("Trailer oficial 2 (Dublado)", "https://www.youtube.com/watch?v=trailerPT_2"),
            new Trailer("Official Trailer 3", "https://www.youtube.com/watch?v=trailerEN-3"),
            new Trailer("Trailer", "https://www.youtube.com/watch?v=trailerEN_1"),
            new Trailer("Official Teaser", "https://www.youtube.com/watch?v=teaserEN_01"));
    }

    @Test
    void aMovieWithoutACollectionOrAloneInItHasNoFranchise() {
        dune2("movie-550-pt-BR.json");
        assertThat(tmdb.related(DUNE_2)).isEqualTo(RelatedContent.NONE);
        server.verify();

        server.reset();
        dune2("movie-693134-related.json");
        server.expect(requestTo(API + "/collection/726871?language=pt-BR")).andRespond(withSuccess(
            "{\"parts\":[{\"id\":693134,\"title\":\"Duna: Parte Dois\",\"release_date\":\"2024-02-27\"}]}", APPLICATION_JSON));
        assertThat(tmdb.related(DUNE_2).works()).isEmpty();
        server.verify();
    }

    @Test
    void frierenSecondSeasonHasTheFirstAsThePreviousOne() {
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=videos%2Cseason%2F1" + VIDEOS))
            .andRespond(json("anime-tv-209867-related.json"));

        RelatedContent found = tmdb.related(ref(FRIEREN_2));

        server.verify();
        assertThat(found.works()).singleElement().satisfies(work -> {
            assertThat(work.relation()).isEqualTo(Relation.PREVIOUS_SEASON);
            assertThat(work.item().ref()).isEqualTo(ref(FRIEREN_1));
            assertThat(work.item().type()).isEqualTo(MediaType.ANIME);
            assertThat(work.item().title()).isEqualTo("Frieren e a Jornada para o Além — 1ª temporada");
            assertThat(work.item().releaseYear()).isEqualTo(2023);
            assertThat(work.item().images().cover()).endsWith("/7Ex1fHqAfQwJrHaAy9rGxPDiBuS.jpg");
        });
        assertThat(found.trailers()).extracting(Trailer::title).as("Japanese is the original language").containsExactly("Season 2 Official Trailer", "第2期PV");
    }

    @Test
    void neighboursFollowTheJapaneseOrderNotTmdbsAndTheAnimesMoviesComeAfterThem() {
        when(slices.movies(95479)).thenReturn(List.of(810693, 999404));
        server.expect(requestTo(API + "/tv/95479?language=pt-BR&append_to_response=videos%2Cseason%2F1" + VIDEOS))
            .andRespond(json("anime-tv-95479-related.json"));
        server.expect(requestTo(API + "/movie/810693?language=pt-BR")).andRespond(json("movie-810693-pt-BR.json"));
        server.expect(requestTo(API + "/movie/999404?language=pt-BR")).andRespond(withStatus(HttpStatus.NOT_FOUND));

        List<RelatedWork> works = tmdb.related(ref(JUJUTSU_2)).works();

        server.verify();
        assertThat(works).extracting(RelatedWork::relation, w -> w.item().ref(), w -> w.item().releaseYear()).containsExactly(
            tuple(Relation.PREVIOUS_SEASON, ref(JUJUTSU_1), 2020),
            tuple(Relation.NEXT_SEASON, ref(JUJUTSU_3), 2026),
            tuple(Relation.ANIME_MOVIE, new ExternalRef("tmdb", "movie:810693"), 2021));
    }

    @Test
    void aSeriesRecommendsUpToFourAndASlicedOneAsItsFirstJapaneseSeason() {
        when(slices.movies(37854)).thenReturn(List.of(810693));
        server.expect(requestTo(API + "/tv/37854?language=pt-BR&append_to_response=recommendations%2Cvideos" + VIDEOS))
            .andRespond(json("tv-37854-related.json"));
        server.expect(requestTo(API + "/movie/810693?language=pt-BR")).andRespond(json("movie-810693-pt-BR.json"));

        List<RelatedWork> works = tmdb.related(new ExternalRef("tmdb", "tv:37854")).works();

        server.verify();
        assertThat(works).extracting(RelatedWork::relation, w -> w.item().ref().externalId(), w -> w.item().type()).containsExactly(
            tuple(Relation.ANIME_MOVIE, "movie:810693", MediaType.MOVIE),
            tuple(Relation.RECOMMENDATION, "anime:15275", MediaType.ANIME),
            tuple(Relation.RECOMMENDATION, "tv:1396", MediaType.SERIES),
            tuple(Relation.RECOMMENDATION, "tv:44217", MediaType.SERIES),
            tuple(Relation.RECOMMENDATION, "tv:66732", MediaType.SERIES));
    }

    @Test
    void whatTmdbOrAnimeListsDoesNotKnowIsNothingAndAnyFailureIsASourceFailure() {
        when(slices.movies(209867)).thenReturn(List.of(810693));
        server.expect(requestTo(API + "/tv/1?language=pt-BR&append_to_response=recommendations%2Cvideos" + VIDEOS))
            .andRespond(withStatus(HttpStatus.NOT_FOUND));
        server.expect(requestTo(API + "/tv/209867?language=pt-BR&append_to_response=videos%2Cseason%2F1" + VIDEOS))
            .andRespond(json("anime-tv-209867-related.json"));
        server.expect(requestTo(API + "/movie/810693?language=pt-BR")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThat(tmdb.related(new ExternalRef("tmdb", "tv:1"))).isEqualTo(RelatedContent.NONE);
        assertThat(tmdb.related(new ExternalRef("tmdb", "anime:1"))).as("no longer sliced").isEqualTo(RelatedContent.NONE);
        assertThat(tmdb.related(new ExternalRef("igdb", "550"))).isEqualTo(RelatedContent.NONE);
        assertThatThrownBy(() -> tmdb.related(ref(FRIEREN_2))).isInstanceOf(CatalogSourceException.class).hasMessageContaining("429");
        server.verify();
    }

    private void dune2(String fixture) {
        server.expect(requestTo(API + "/movie/693134?language=pt-BR&append_to_response=videos" + VIDEOS)).andRespond(json(fixture));
    }

    private static ExternalRef ref(AnimeSeasonSlice slice) {
        return new ExternalRef("tmdb", "anime:" + slice.sourceKey());
    }

    private static ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/tmdb/" + fixture), APPLICATION_JSON);
    }
}
