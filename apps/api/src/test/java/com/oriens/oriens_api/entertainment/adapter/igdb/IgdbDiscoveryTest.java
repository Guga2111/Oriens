package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverPage;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Decade;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Platform;
import com.oriens.oriens_api.entertainment.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.ExpectedCount.manyTimes;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Task #238: IGDB discovery against recorded responses (fixtures/igdb), never the network. */
class IgdbDiscoveryTest {
    private static final String CLIENT_ID = "synthetic-igdb-client-id";
    private static final String TOKEN = "synthetic-twitch-app-token-abcdef0123";
    private static final String API = "https://api.igdb.com/v4";
    private static final String FIELDS = "fields name,summary,first_release_date,cover.image_id,screenshots.image_id,"
        + "artworks.image_id,genres.name,platforms.name,aggregated_rating,aggregated_rating_count;";

    private MockRestServiceServer twitch;
    private MockRestServiceServer server;
    private IgdbCatalogProvider igdb;

    @BeforeEach
    void setup() {
        RestClient.Builder tokens = IgdbConfiguration.client(IgdbConfiguration.TOKEN_URL);
        RestClient.Builder api = IgdbConfiguration.api(CLIENT_ID);
        twitch = MockRestServiceServer.bindTo(tokens).build();
        server = MockRestServiceServer.bindTo(api).build();
        Clock clock = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneOffset.UTC);
        igdb = new IgdbCatalogProvider(api.build(), new IgdbToken(tokens.build(), CLIENT_ID, "synthetic-secret", clock), new IgdbRateLimit());
        twitch.expect(once(), requestTo("https://id.twitch.tv/oauth2/token"))
            .andRespond(withSuccess(new ClassPathResource("fixtures/igdb/token.json"), APPLICATION_JSON));
    }

    @Test
    void gamesFilterByGenrePlatformDecadeAndRatingWithoutAgeRatingOrRuntime() {
        DiscoverCapabilities games = igdb.discovery(MediaType.GAME).orElseThrow();
        assertThat(games.genres()).extracting(DiscoverCapabilities.Genre::id)
            .contains(MediaGenre.RPG, MediaGenre.INDIE, MediaGenre.STRATEGY).doesNotContain(MediaGenre.ROMANCE);
        assertThat(games.platforms()).containsExactly(Platform.values());
        assertThat(games.ageRatings()).isEmpty();
        assertThat(games.runtime()).isFalse();
        assertThat(games.rating()).isTrue();
        assertThat(games.decades()).isTrue();
        assertThat(igdb.discovery(MediaType.MOVIE)).isEmpty();
    }

    @Test
    void aQueryBecomesOneApicalypseBodyOfIdsAndNumbersOnly() {
        server.expect(requestTo(API + "/games")).andExpect(method(HttpMethod.POST))
            .andExpect(header("Authorization", "Bearer " + TOKEN))
            .andExpect(content().string(FIELDS + " where version_parent = null & genres = (2,12,31) & platforms = (6,167)"
                + " & first_release_date >= 1262304000 & first_release_date < 1577836800 & aggregated_rating >= 75"
                + " & aggregated_rating <= 95 & aggregated_rating != null; sort aggregated_rating desc; limit 21; offset 20;"))
            .andRespond(withSuccess(new ClassPathResource("fixtures/igdb/search-games.json"), APPLICATION_JSON));

        DiscoverPage page = igdb.discover(new DiscoverQuery(MediaType.GAME, Set.of(MediaGenre.RPG, MediaGenre.ADVENTURE),
            Decade.DECADE_2010, Set.of(), Set.of(Platform.PLAYSTATION_5, Platform.PC), new BigDecimal("7.5"), new BigDecimal("9.5"),
            null, null, Order.RATING, Sort.Direction.DESC, 2));

        server.verify();
        assertThat(page.hasMore()).isFalse();
        assertThat(page.items()).extracting(CatalogItem::ref).first().isEqualTo(new ExternalRef("igdb", "1942"));
        assertThat(page.items().getFirst().externalRating()).isEqualByComparingTo("9.27");
    }

    @Test
    void popularityIsTheNumberOfRatingsAndOneRowPastThePageMeansMore() {
        String rows = IntStream.rangeClosed(1, 21).mapToObj(i -> "{\"id\":" + i + ",\"name\":\"Jogo " + i + "\"}")
            .collect(Collectors.joining(",", "[", "]"));
        server.expect(requestTo(API + "/games"))
            .andExpect(content().string(FIELDS + " where version_parent = null & first_release_date < 631152000;"
                + " sort total_rating_count desc; limit 21; offset 0;"))
            .andRespond(withSuccess(rows, APPLICATION_JSON));

        DiscoverPage page = igdb.discover(new DiscoverQuery(MediaType.GAME, Set.of(), Decade.EARLIER, Set.of(), Set.of(), null,
            null, null, null, Order.POPULARITY, Sort.Direction.DESC, 1));

        server.verify();
        assertThat(page.hasMore()).isTrue();
        assertThat(page.items()).hasSize(20).extracting(CatalogItem::title).startsWith("Jogo 1").endsWith("Jogo 20");
    }

    @Test
    void discoveryWaitsInTheSameFourPerSecondWindowAsSearch() {
        server.expect(manyTimes(), requestTo(API + "/games")).andRespond(withSuccess("[]", APPLICATION_JSON));
        DiscoverQuery query = new DiscoverQuery(MediaType.GAME, Set.of(), null, Set.of(), Set.of(), null, null, null, null,
            Order.TITLE, Sort.Direction.ASC, 1);

        long start = System.nanoTime();
        for (int k = 0; k < IgdbRateLimit.PER_SECOND + 1; k++) igdb.discover(query);

        assertThat(Duration.ofNanos(System.nanoTime() - start)).as("the fifth call waits for the window")
            .isGreaterThanOrEqualTo(Duration.ofMillis(900));
    }
}
