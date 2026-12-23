package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.application.CatalogSanitizer;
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
import org.springframework.test.web.client.ResponseActions;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Task #227: the IGDB adapter against recorded responses (fixtures/igdb), never the network. */
@ExtendWith(OutputCaptureExtension.class)
class IgdbCatalogProviderTest {
    private static final String CLIENT_ID = "synthetic-igdb-client-id";
    private static final String SECRET = "synthetic-igdb-client-secret-0123456789";
    private static final String TOKEN = "synthetic-twitch-app-token-abcdef0123";
    private static final String API = "https://api.igdb.com/v4";
    private static final String TWITCH = "https://id.twitch.tv/oauth2/token";
    private static final String FIELDS = "fields name,summary,first_release_date,cover.image_id,screenshots.image_id,"
        + "artworks.image_id,genres.name,platforms.name,aggregated_rating,aggregated_rating_count;";
    private static final String DETAIL_FIELDS = FIELDS.replace(";", ",external_games.url,websites.url;");
    private static final ExternalRef WITCHER = new ExternalRef("igdb", "1942");

    private final MutableClock clock = new MutableClock(Instant.parse("2026-03-20T15:00:00Z"));
    private MockRestServiceServer twitch;
    private MockRestServiceServer server;
    private IgdbCatalogProvider igdb;

    @BeforeEach
    void setup() {
        RestClient.Builder tokens = IgdbConfiguration.client(IgdbConfiguration.TOKEN_URL);
        RestClient.Builder api = IgdbConfiguration.api(CLIENT_ID);
        twitch = MockRestServiceServer.bindTo(tokens).build();
        server = MockRestServiceServer.bindTo(api).build();
        igdb = new IgdbCatalogProvider(api.build(), new IgdbToken(tokens.build(), CLIENT_ID, SECRET, clock), new IgdbRateLimit());
    }

    @Test
    void searchGetsTheAppTokenFromTwitchAndSendsItWithTheClientIdOnlyInHeaders() {
        expectToken();
        server.expect(requestTo(API + "/games")).andExpect(method(HttpMethod.POST))
            .andExpect(header("Client-ID", CLIENT_ID))
            .andExpect(header("Authorization", "Bearer " + TOKEN))
            .andExpect(content().string("search \"witcher\"; " + FIELDS + " where version_parent = null; limit 20;"))
            .andRespond(json("search-games.json"));

        List<CatalogItem> found = igdb.search("witcher", Set.of(MediaType.GAME, MediaType.MOVIE));

        twitch.verify();
        server.verify();
        assertThat(found).extracting(CatalogItem::ref).containsExactly(WITCHER, new ExternalRef("igdb", "22439"),
            new ExternalRef("igdb", "999002"));
        CatalogItem witcher = found.getFirst();
        assertThat(witcher.type()).isEqualTo(MediaType.GAME);
        assertThat(witcher.title()).isEqualTo("The Witcher 3: Wild Hunt");
        assertThat(witcher.releaseDate()).isEqualTo(LocalDate.of(2015, 5, 19));
        assertThat(witcher.releaseYear()).isEqualTo(2015);
        assertThat(witcher.externalRating()).as("aggregated 92.7 of 100").isEqualByComparingTo("9.27");
        assertThat(witcher.genres()).containsExactly("Role-playing (RPG)", "Adventure");
        assertThat(witcher.platforms()).containsExactly("PC (Microsoft Windows)", "PlayStation 4", "Xbox One");
        assertThat(witcher.images()).isEqualTo(new ImageSet(
            "https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg",
            "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1wyy.jpg",
            "https://images.igdb.com/igdb/image/upload/t_screenshot_big/em1y2ugcwy2myuhvb9db.jpg"));
        CatalogItem expansion = found.get(1);
        assertThat(expansion.images()).as("an image id outside the IGDB pattern is no cover; the artwork is the banner")
            .isEqualTo(new ImageSet(null, null, "https://images.igdb.com/igdb/image/upload/t_screenshot_big/ar6b2.jpg"));
        assertThat(expansion.externalRating()).as("no critic reviews is no rating").isNull();
        assertThat(found.get(2).releaseDate()).isNull();
        assertThat(found.get(2).images()).isEqualTo(ImageSet.NONE);
    }

    @Test
    void theTokenIsReusedUntilTenMinutesBeforeItExpires() {
        expectToken();
        server.expect(once(), requestTo(API + "/games")).andRespond(withSuccess("[]", APPLICATION_JSON));
        server.expect(once(), requestTo(API + "/games")).andRespond(withSuccess("[]", APPLICATION_JSON));
        igdb.search("witcher", Set.of(MediaType.GAME));
        clock.advance(Duration.ofSeconds(5_011_271).minus(IgdbToken.RENEW_BEFORE).minusSeconds(1));
        igdb.search("zelda", Set.of(MediaType.GAME));
        twitch.verify();
        server.verify();

        twitch.reset();
        server.reset();
        expectToken();
        server.expect(requestTo(API + "/games")).andExpect(header("Authorization", "Bearer " + TOKEN))
            .andRespond(withSuccess("[]", APPLICATION_JSON));
        clock.advance(Duration.ofSeconds(1));
        igdb.search("mario", Set.of(MediaType.GAME));
        twitch.verify();
        server.verify();
    }

    @Test
    void aTokenIgdbRejectsIsDiscardedAndTheNextCallAsksTwitchAgain() {
        expectToken();
        server.expect(requestTo(API + "/games")).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(requestTo(API + "/games")).andRespond(withSuccess("[]", APPLICATION_JSON));
        assertThatThrownBy(() -> igdb.search("witcher", Set.of(MediaType.GAME)))
            .isInstanceOf(CatalogSourceException.class).hasMessageContaining("401");
        twitch.verify();

        twitch.reset();
        expectToken();
        assertThat(igdb.search("witcher", Set.of(MediaType.GAME))).isEmpty();
        twitch.verify();
        server.verify();
    }

    @Test
    void detailsReadOneGameByIdWithPlatformsGenresRatingAndDate() {
        expectToken();
        server.expect(requestTo(API + "/games")).andExpect(content().string(DETAIL_FIELDS + " where id = 1942; limit 1;"))
            .andRespond(json("game-1942.json"));
        expectTime().andRespond(json("game-time-1942.json"));
        server.expect(requestTo(API + "/games")).andExpect(content().string(DETAIL_FIELDS + " where id = 404; limit 1;"))
            .andRespond(withSuccess("[]", APPLICATION_JSON));

        CatalogItem witcher = igdb.details(WITCHER).orElseThrow();

        assertThat(witcher.description()).startsWith("RPG and sequel");
        assertThat(witcher.platforms()).containsExactly("PC (Microsoft Windows)", "PlayStation 4", "Xbox One", "Nintendo Switch");
        assertThat(witcher.externalRating()).isEqualByComparingTo("9.27");
        assertThat(witcher.releaseDate()).isEqualTo(LocalDate.of(2015, 5, 19));
        assertThat(witcher.images().banner()).as("the first screenshot")
            .isEqualTo("https://images.igdb.com/igdb/image/upload/t_screenshot_big/em1y2ugcwy2myuhvb9db.jpg");
        assertThat(witcher.runtimeMinutes()).as("hours played never come from the source").isNull();
        assertThat(igdb.details(new ExternalRef("igdb", "404"))).isEmpty();
        server.verify();
    }

    /** Task #240: the store is the one that serves the page; other sites are left out and nothing is built from an id. */
    @Test
    void detailsBringTheStorePagesOfIgdbAndTheTimeToBeatInMinutes() {
        expectToken();
        server.expect(requestTo(API + "/games")).andRespond(json("game-1942.json"));
        expectTime().andRespond(json("game-time-1942.json"));

        CatalogItem witcher = igdb.details(WITCHER).orElseThrow();

        server.verify();
        assertThat(witcher.timeToBeat()).as("hastily 183 600 s and completely 622 810 s").isEqualTo(new TimeToBeat(3060, 10_380));
        assertThat(witcher.stores()).extracting(StoreLink::store).containsExactly(GameStore.STEAM, GameStore.STEAM,
            GameStore.PLAYSTATION, GameStore.PLAYSTATION, GameStore.STEAM, GameStore.GOG, GameStore.NINTENDO);
        assertThat(CatalogSanitizer.item(witcher).stores()).as("HTTPS only, one per store, the first safe one").containsExactly(
            new StoreLink(GameStore.STEAM, "https://store.steampowered.com/app/292030"),
            new StoreLink(GameStore.GOG, "https://www.gog.com/en/game/the_witcher_3_wild_hunt"),
            new StoreLink(GameStore.PLAYSTATION, "https://store.playstation.com/en-us/product/UP4497-CUSA00527_00-0000000000000001"),
            new StoreLink(GameStore.NINTENDO, "https://www.nintendo.com/us/store/products/the-witcher-3-wild-hunt-switch/"));
    }

    @Test
    void aMissingOrPartialTimeToBeatIsNeverFilledFromAnotherField() {
        expectToken();
        String game = "[{\"id\":1942,\"name\":\"The Witcher 3: Wild Hunt\"}]";
        for (String time : List.of("[]", "[{\"id\":1,\"normally\":7200}]", "[{\"id\":1,\"hastily\":0,\"completely\":5400}]",
            "[{\"id\":1,\"hastily\":20,\"completely\":-1}]")) {
            server.expect(requestTo(API + "/games")).andRespond(withSuccess(game, APPLICATION_JSON));
            expectTime().andRespond(withSuccess(time, APPLICATION_JSON));
        }

        CatalogItem none = igdb.details(WITCHER).orElseThrow();
        assertThat(none.timeToBeat()).isEqualTo(TimeToBeat.NONE);
        assertThat(none.stores()).isEmpty();
        assertThat(igdb.details(WITCHER).orElseThrow().timeToBeat()).as("normally mixes in extras").isEqualTo(TimeToBeat.NONE);
        assertThat(igdb.details(WITCHER).orElseThrow().timeToBeat()).isEqualTo(new TimeToBeat(null, 90));
        assertThat(CatalogSanitizer.item(igdb.details(WITCHER).orElseThrow()).timeToBeat()).as("under a minute").isEqualTo(TimeToBeat.NONE);
        server.verify();
    }

    @Test
    void aFailedTimeToBeatIsUnknownAndKeepsTheRestOfTheDetails(CapturedOutput output) {
        expectToken();
        server.expect(requestTo(API + "/games")).andRespond(json("game-1942.json"));
        expectTime().andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        CatalogItem witcher = igdb.details(WITCHER).orElseThrow();

        server.verify();
        assertThat(witcher.timeToBeat()).as("null, not NONE: the snapshot keeps what it has").isNull();
        assertThat(witcher.title()).isEqualTo("The Witcher 3: Wild Hunt");
        assertThat(witcher.stores()).isNotEmpty();
        assertThat(output.getAll()).contains("IGDB time to beat unavailable").doesNotContain(TOKEN, SECRET);
    }

    @Test
    void foreignOrMalformedReferencesAndOtherTypesNeverReachTheSource() {
        assertThat(igdb.details(new ExternalRef("tmdb", "1942"))).isEmpty();
        assertThat(igdb.details(new ExternalRef("igdb", "1942; where id > 0"))).isEmpty();
        assertThat(igdb.details(new ExternalRef("igdb", "0"))).isEmpty();
        assertThat(igdb.search("witcher", Set.of(MediaType.MOVIE, MediaType.BOOK))).isEmpty();
        assertThat(igdb.search(" \"\\ ", Set.of(MediaType.GAME))).isEmpty();
        assertThat(igdb.episodes(WITCHER, 1)).isEmpty();
        assertThat(igdb.releases(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31), Set.of(MediaType.MOVIE))).isEmpty();
        twitch.verify();
        server.verify();
    }

    @Test
    void aSearchTermCannotCloseItsQuotesOrAddClauses() {
        expectToken();
        server.expect(requestTo(API + "/games"))
            .andExpect(content().string("search \"zelda ; where id = 1; limit 500;\"; " + FIELDS + " where version_parent = null; limit 20;"))
            .andRespond(withSuccess("[]", APPLICATION_JSON));

        igdb.search("zelda\"; where id = 1; limit 500;\\", Set.of(MediaType.GAME));

        server.verify();
    }

    @Test
    void releasesAreTheMostVisitedGamesDatedInThePeriodEachOnItsFirstDate() {
        expectToken();
        server.expect(requestTo(API + "/release_dates")).andExpect(content().string("fields date,game.name,game.cover.image_id;"
                + " where date >= 1772323200 & date < 1775001600 & game.version_parent = null; sort date asc; limit 500;"))
            .andRespond(json("release-dates-2026-03.json"));
        server.expect(requestTo(API + "/popularity_primitives")).andExpect(content().string(
                "fields game_id,value; where game_id = (300001,300002,300003) & popularity_type = 1; limit 500;"))
            .andRespond(json("popularity-2026-03.json"));

        List<ReleaseInfo> releases = igdb.releases(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31), Set.of(MediaType.GAME));

        server.verify();
        assertThat(releases).containsExactly(
            new ReleaseInfo(new ExternalRef("igdb", "300002"), MediaType.GAME, "Starfall Tactics", new ImageSet(
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co9bbb.jpg",
                "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co9bbb.jpg", null), LocalDate.of(2026, 3, 8), null, null),
            new ReleaseInfo(new ExternalRef("igdb", "300001"), MediaType.GAME, "Pocket Garden", new ImageSet(
                "https://images.igdb.com/igdb/image/upload/t_cover_big/co9aaa.jpg",
                "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co9aaa.jpg", null), LocalDate.of(2026, 3, 1), null, null),
            new ReleaseInfo(new ExternalRef("igdb", "300003"), MediaType.GAME, "Quiet Harbor", ImageSet.NONE,
                LocalDate.of(2026, 3, 22), null, null));
    }

    @Test
    void rateLimitErrorsAndTokenFailuresAreSourceFailuresWithoutCredentials(CapturedOutput output) {
        expectToken();
        server.expect(requestTo(API + "/games")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(requestTo(API + "/games")).andRespond(withServerError());
        server.expect(requestTo(API + "/games")).andRespond(withSuccess("{not json", APPLICATION_JSON));
        server.expect(requestTo(API + "/games")).andRespond(withException(new IOException("connection reset")));

        assertThatThrownBy(() -> igdb.details(WITCHER)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("429");
        assertThatThrownBy(() -> igdb.details(WITCHER)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("500");
        assertThatThrownBy(() -> igdb.details(WITCHER)).isInstanceOf(CatalogSourceException.class).hasMessageContaining("unreadable");
        assertThatThrownBy(() -> igdb.details(WITCHER)).isInstanceOf(CatalogSourceException.class)
            .satisfies(e -> assertThat(e.getMessage()).doesNotContain(TOKEN, SECRET));
        server.verify();

        RestClient.Builder tokens = IgdbConfiguration.client(IgdbConfiguration.TOKEN_URL);
        MockRestServiceServer refused = MockRestServiceServer.bindTo(tokens).build();
        refused.expect(requestTo(TWITCH)).andRespond(withBadRequest().body("{\"message\":\"invalid client secret\"}"));
        refused.expect(requestTo(TWITCH)).andRespond(withSuccess("{\"access_token\":\"\",\"expires_in\":0}", APPLICATION_JSON));
        IgdbToken token = new IgdbToken(tokens.build(), CLIENT_ID, SECRET, clock);
        assertThatThrownBy(token::current).isInstanceOf(CatalogSourceException.class).hasMessageContaining("400")
            .satisfies(e -> assertThat(e.getMessage()).doesNotContain(SECRET));
        assertThatThrownBy(token::current).isInstanceOf(CatalogSourceException.class).hasMessageContaining("incomplete");
        refused.verify();

        assertThat(output.getAll()).doesNotContain(TOKEN, SECRET);
    }

    /**
     * A burst of 10 searches against a local IGDB that takes 2 s per answer: no more than 4 requests start in any
     * second, no more than 8 are open at once, and every search still answers.
     */
    @Test
    void aBurstOfSearchesRespectsFourPerSecondAndEightOpenWithoutFailing() throws Exception {
        List<Long> arrivals = Collections.synchronizedList(new ArrayList<>());
        AtomicInteger open = new AtomicInteger();
        AtomicInteger maxOpen = new AtomicInteger();
        HttpServer local = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        local.setExecutor(Executors.newCachedThreadPool());
        local.createContext("/oauth2/token", exchange -> respond(exchange, "{\"access_token\":\"" + TOKEN + "\",\"expires_in\":3600}"));
        local.createContext("/v4/games", exchange -> {
            arrivals.add(System.nanoTime());
            maxOpen.accumulateAndGet(open.incrementAndGet(), Math::max);
            try {
                Thread.sleep(2_000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                open.decrementAndGet();
            }
            respond(exchange, "[{\"id\":1942,\"name\":\"The Witcher 3: Wild Hunt\"}]");
        });
        local.start();
        ExecutorService burst = Executors.newVirtualThreadPerTaskExecutor();
        try {
            String base = "http://127.0.0.1:" + local.getAddress().getPort();
            IgdbCatalogProvider limited = new IgdbCatalogProvider(IgdbConfiguration.api(CLIENT_ID).baseUrl(base + "/v4").build(),
                new IgdbToken(IgdbConfiguration.client(base + "/oauth2").build(), CLIENT_ID, SECRET, clock), new IgdbRateLimit());
            List<Future<List<CatalogItem>>> searches = new ArrayList<>();
            for (int i = 0; i < 10; i++) searches.add(burst.submit(() -> limited.search("witcher", Set.of(MediaType.GAME))));

            for (Future<List<CatalogItem>> search : searches)
                assertThat(search.get(20, TimeUnit.SECONDS)).extracting(CatalogItem::ref).containsExactly(WITCHER);

            List<Long> sorted = arrivals.stream().sorted().toList();
            assertThat(sorted).hasSize(10);
            for (int i = 0; i + IgdbRateLimit.PER_SECOND < sorted.size(); i++)
                assertThat(Duration.ofNanos(sorted.get(i + IgdbRateLimit.PER_SECOND) - sorted.get(i)))
                    .as("the 5th request after request %d starts a second later", i).isGreaterThan(Duration.ofMillis(950));
            assertThat(maxOpen.get()).isEqualTo(IgdbRateLimit.OPEN);
        } finally {
            burst.shutdownNow();
            local.stop(0);
        }
    }

    private static void respond(com.sun.net.httpserver.HttpExchange exchange, String json) throws IOException {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }

    private ResponseActions expectTime() {
        return server.expect(requestTo(API + "/game_time_to_beats")).andExpect(method(HttpMethod.POST))
            .andExpect(content().string("fields hastily,completely; where game_id = 1942; limit 1;"));
    }

    private void expectToken() {
        twitch.expect(once(), requestTo(TWITCH)).andExpect(method(HttpMethod.POST))
            .andExpect(content().contentTypeCompatibleWith(org.springframework.http.MediaType.APPLICATION_FORM_URLENCODED))
            .andExpect(content().formDataContains(java.util.Map.of("client_id", CLIENT_ID, "client_secret", SECRET,
                "grant_type", "client_credentials")))
            .andRespond(json("token.json"));
    }

    private static ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/igdb/" + fixture), APPLICATION_JSON);
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) { this.now = now; }

        void advance(Duration by) { now = now.plus(by); }

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }

        @Override public Clock withZone(ZoneId zone) { return this; }

        @Override public Instant instant() { return now; }
    }
}
