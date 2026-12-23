package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.entertainment.application.AnimeSliceSource.Download;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;
import com.oriens.oriens_api.entertainment.domain.AnimeSeriesMovie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.TEXT_PLAIN;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/**
 * Task #226: the anime-lists source against a recorded excerpt of anime-list-mini.json (fixtures/anime-lists, real
 * entries of 08/12/2026), never the network.
 */
class AnimeListsSliceSourceTest {
    private static final String URL = "https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-mini.json";
    private static final String ETAG = "\"76b086bdc128b438c8fbdae16c602610759ded0ee3f70ed190bb660655bb2454\"";

    private MockRestServiceServer server;
    private AnimeListsSliceSource source;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = AnimeListsConfiguration.client();
        server = MockRestServiceServer.bindTo(builder).build();
        source = new AnimeListsSliceSource(builder.build());
    }

    @Test
    void theRecordedListKeepsOnlyEntriesWithATmdbSeriesSeasonAndTheFirstOfEachPlace() {
        server.expect(requestTo(URL)).andExpect(method(HttpMethod.GET))
            .andExpect(headerDoesNotExist(HttpHeaders.IF_NONE_MATCH))
            .andExpect(headerDoesNotExist(HttpHeaders.AUTHORIZATION))
            .andRespond(withSuccess(new ClassPathResource("fixtures/anime-lists/anime-list-mini.json"), TEXT_PLAIN).header(HttpHeaders.ETAG, ETAG));

        Download download = source.fetch(null).orElseThrow();

        server.verify();
        assertThat(download.version()).isEqualTo(ETAG);
        assertThat(download.slices()).containsExactly(
            new AnimeSeasonSlice("102", 35790, 1, 0, null),   // Cardcaptor Sakura: no season.tvdb
            new AnimeSeasonSlice("837", 26444, 1, 0, 1),      // D.C. — Da Capo II and III share its place and are dropped
            new AnimeSeasonSlice("15275", 95479, 1, 0, 1),    // Jujutsu Kaisen (MAL 40748)
            new AnimeSeasonSlice("17196", 95479, 2, 0, 2),    // Jujutsu Kaisen T2 (MAL 51009): series 95479, TMDB season 2
            new AnimeSeasonSlice("17617", 209867, 1, 0, 1),   // Frieren (MAL 52991)
            new AnimeSeasonSlice("18363", 95479, 1, 47, 3),   // Jujutsu Kaisen: Culling Game (MAL 57658)
            new AnimeSeasonSlice("18886", 209867, 1, 28, 2)); // Frieren T2 (MAL 59978): offset 28
        assertThat(download.movies()).as("tied by the shared tvdb_id; Princess Mononoke has none").containsExactlyInAnyOrder(
            new AnimeSeriesMovie(95479, 810693),  // Jujutsu Kaisen 0, on tvdb 377543 like the three seasons
            new AnimeSeriesMovie(37854, 19576), new AnimeSeriesMovie(37854, 23446)); // One Piece movies 1 and 2, on tvdb 81797
        assertThat(download.slices()).as("One Piece (no season), a season-0 special, a movie and an entry without TMDB")
            .noneMatch(s -> s.tmdbTvId() == 37854 || s.tmdbTvId() == 26209);
    }

    @Test
    void anUnchangedListAnswers304WithTheKnownETag() {
        server.expect(requestTo(URL)).andExpect(header(HttpHeaders.IF_NONE_MATCH, ETAG)).andRespond(withStatus(HttpStatus.NOT_MODIFIED));

        assertThat(source.fetch(ETAG)).isEmpty();
        server.verify();
    }

    @Test
    void malformedEntriesAreSkipped() {
        String list = """
            [{"anidb_id": 1, "themoviedb_id": {"tv": 10}, "season": {"tmdb": 1, "tvdb": 1}, "episode_offset": {"tmdb": -3}},
             {"anidb_id": 2, "themoviedb_id": {"tv": "10"}, "season": {"tmdb": 1}},
             {"themoviedb_id": {"tv": 10}, "season": {"tmdb": 1}},
             {"anidb_id": 3, "themoviedb_id": 10, "season": {"tmdb": 1}},
             {"anidb_id": 4, "themoviedb_id": {"tv": 10}, "season": {"tmdb": "2"}},
             "not an entry",
             {"anidb_id": 5, "themoviedb_id": {"tv": 10}, "season": {"tmdb": 2, "tvdb": 0}, "episode_offset": {"tmdb": 12}},
             {"anidb_id": 5, "themoviedb_id": {"tv": 10}, "season": {"tmdb": 3}}]
            """;

        assertThat(AnimeListsSliceSource.read("v1", list.getBytes(StandardCharsets.UTF_8)).slices())
            .as("the repeated AniDB id keeps its first entry").containsExactly(new AnimeSeasonSlice("5", 10, 2, 12, null));
    }

    @Test
    void aMovieBelongsToEverySeriesOfItsTvdbIdOnceAndMalformedOnesAreSkipped() {
        String list = """
            [{"tvdb_id": 7, "themoviedb_id": {"movie": [100, 101, "102", -1]}},
             {"anidb_id": 1, "tvdb_id": 7, "themoviedb_id": {"tv": 10}, "season": {"tmdb": 1}},
             {"anidb_id": 2, "tvdb_id": 7, "themoviedb_id": {"tv": 11}, "season": {"tmdb": 0}},
             {"tvdb_id": 7, "themoviedb_id": {"movie": [100]}},
             {"tvdb_id": 7, "themoviedb_id": {"movie": 103}},
             {"tvdb_id": 8, "themoviedb_id": {"movie": [104]}},
             {"tvdb_id": "7", "themoviedb_id": {"movie": [105]}},
             {"themoviedb_id": {"movie": [106]}},
             {"anidb_id": 3, "themoviedb_id": {"tv": 12}, "season": {"tmdb": 1}},
             null, "not an entry"]
            """;

        assertThat(AnimeListsSliceSource.read("v1", list.getBytes(StandardCharsets.UTF_8)).movies()).containsExactlyInAnyOrder(
            new AnimeSeriesMovie(10, 100), new AnimeSeriesMovie(11, 100), new AnimeSeriesMovie(10, 101), new AnimeSeriesMovie(11, 101));
    }

    @Test
    void anUnreadableOrEmptyListOrAFailingSourceFailsTheWholeRead() {
        server.expect(requestTo(URL)).andRespond(withServerError());
        server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(requestTo(URL)).andRespond(withSuccess("[{\"anidb_id\": 1,", TEXT_PLAIN));
        server.expect(requestTo(URL)).andRespond(withSuccess("{\"entries\": []}", TEXT_PLAIN));
        server.expect(requestTo(URL)).andRespond(withSuccess("[{\"anidb_id\": 69, \"themoviedb_id\": {\"tv\": 37854}}]", TEXT_PLAIN));
        server.expect(requestTo(URL)).andRespond(withException(new IOException("connection reset")));

        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("500");
        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("429");
        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("unreadable");
        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("not an array");
        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("without slices");
        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("request failed");
        server.verify();
    }

    @Test
    void aListFarBiggerThanExpectedIsRefused() {
        byte[] huge = new byte[AnimeListsSliceSource.MAX_BYTES + 1];
        java.util.Arrays.fill(huge, (byte) ' ');
        server.expect(requestTo(URL)).andRespond(withSuccess(huge, TEXT_PLAIN));

        assertThatThrownBy(() -> source.fetch(null)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("larger than");
        server.verify();
    }
}
