package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.domain.SeasonInfo;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #232: the Resumo over the HTTP API with the product's today fixed on 20/12/2026, reproducing the spec's December
 * 2026 example for one account while another account tracks more in the same days.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-summary-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-summary-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentSummaryPostgresTest {
    @TestConfiguration
    static class Setup {
        @Bean FakeCatalogProvider fakeMedia() { return new FakeCatalogProvider("fake-media"); }
        /** 20/12/2026, 12:00 in America/Recife. */
        @Bean @Primary Clock fixedClock() { return Clock.fixed(Instant.parse("2026-12-20T15:00:00Z"), ZoneOffset.UTC); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired FakeCatalogProvider media;
    @Autowired EntityManagerFactory emf;

    private RequestPostProcessor owner;
    private RequestPostProcessor other;

    @BeforeEach
    void setup() {
        owner = SignedIn.as(user().getEmail(), "USER");
        other = SignedIn.as(user().getEmail(), "USER");
    }

    @Test
    void decemberExampleGivesTheSpecTotalsAndAnotherAccountNeverEntersThem() throws Exception {
        December mine = december(owner);
        december(other);
        // The other account tracks more on the same days: none of it may reach the owner's figures.
        long theirMovie = add(MediaType.MOVIE, i -> runtime(i, 200), other);
        ok(post(path(theirMovie, "/watch")), "{\"watchedOn\":\"2026-12-03\"}", other);
        long theirGame = add(MediaType.GAME, Function.identity(), other);
        created(post(path(theirGame, "/game-sessions")), "{\"minutes\":600,\"playedOn\":\"2026-12-04\"}", other);

        JsonNode summary = ok(get("/api/v1/entertainment/summary").param("period", "MONTH"), null, owner);

        assertThat(summary.path("from").asString()).isEqualTo("2026-12-01");
        assertThat(summary.path("to").asString()).isEqualTo("2026-12-20");
        JsonNode month = summary.path("indicators");
        assertThat(month.path("watchedMinutes").asLong()).as("4 h 24 min").isEqualTo(264);
        assertThat(month.path("playedMinutes").asLong()).as("2 h 15 min").isEqualTo(135);
        assertThat(month.path("pagesRead").asLong()).isEqualTo(24);
        assertThat(month.path("episodes").asInt()).isEqualTo(6);
        assertThat(month.path("averageRating").decimalValue()).isEqualByComparingTo("8");
        assertThat(month.path("completionRate").asInt()).isEqualTo(50);
        assertThat(month.path("completed").asInt()).isEqualTo(1);
        assertThat(month.path("dropped").asInt()).isEqualTo(1);
        assertThat(summary.path("inProgress").asInt()).as("series, book and the awaiting anime").isEqualTo(3);
        assertThat(summary.path("backlog").asInt()).as("the movie premiering in January").isEqualTo(1);

        JsonNode november = summary.path("previous");
        assertThat(november.path("from").asString()).isEqualTo("2026-11-01");
        assertThat(november.path("to").asString()).isEqualTo("2026-11-20");
        assertThat(november.path("indicators").path("episodes").asInt()).as("the anime's 8 episodes on 20/11").isEqualTo(8);
        assertThat(november.path("indicators").path("watchedMinutes").asLong()).isEqualTo(192);

        JsonNode timeline = summary.path("timeline");
        assertThat(timeline).hasSize(20);
        assertThat(timeline.get(1).path("start").asString()).isEqualTo("2026-12-02");
        assertThat(timeline.get(1).path("completed").asInt()).isEqualTo(1);
        assertThat(timeline.get(1).path("watchedMinutes").asLong()).isEqualTo(120);
        assertThat(summary.path("completedByType")).hasSize(1);
        assertThat(summary.path("completedByType").get(0).path("type").asString()).isEqualTo("MOVIE");
        assertThat(summary.path("ratings")).hasSize(1);
        assertThat(summary.path("ratings").get(0).path("rating").asInt()).isEqualTo(8);

        JsonNode going = summary.path("continueItems");
        assertThat(going).extracting(c -> c.path("entry").path("id").asLong())
            .as("pinned first, then the latest record").containsExactly(mine.anime, mine.book, mine.series);
        assertThat(going.get(0).path("entry").path("awaitingRelease").asBoolean()).isTrue();
        assertThat(going.get(0).path("upcomingEpisode").path("episode").asInt()).isEqualTo(9);
        assertThat(going.get(0).path("upcomingOn").asString()).isEqualTo("2026-12-27");
        assertThat(going.get(2).path("entry").path("nextEpisode").path("episode").asInt()).isEqualTo(7);

        JsonNode upcoming = summary.path("upcoming");
        assertThat(upcoming).extracting(u -> u.path("entryId").asLong()).containsExactly(mine.anime, mine.premiere);
        assertThat(upcoming.get(0).path("date").asString()).isEqualTo("2026-12-27");
        assertThat(upcoming.get(1).path("date").asString()).isEqualTo("2027-01-10");
        assertThat(upcoming.get(1).path("episode").isNull()).isTrue();

        JsonNode activity = summary.path("activity");
        assertThat(activity).hasSize(12);
        assertThat(activity.get(0).path("entryId").asLong()).as("the game dropped today").isEqualTo(mine.game);
        assertThat(activity.get(0).path("record").path("type").asString()).isEqualTo("STATUS");
        assertThat(activity.get(0).path("record").path("toStatus").asString()).isEqualTo("DROPPED");
        List<Long> owners = new ArrayList<>();
        activity.forEach(a -> owners.add(a.path("entryId").asLong()));
        assertThat(owners).as("only the owner's entries").allMatch(mine::owns);
    }

    @Test
    void theOtherAccountSeesItsOwnTotalsAndAnEmptyAccountSeesZeros() throws Exception {
        december(owner);
        long theirGame = add(MediaType.GAME, Function.identity(), other);
        created(post(path(theirGame, "/game-sessions")), "{\"minutes\":600,\"playedOn\":\"2026-12-04\"}", other);

        JsonNode theirs = ok(get("/api/v1/entertainment/summary"), null, other);
        assertThat(theirs.path("indicators").path("playedMinutes").asLong()).isEqualTo(600);
        assertThat(theirs.path("indicators").path("watchedMinutes").asLong()).isZero();
        assertThat(theirs.path("indicators").path("averageRating").isNull()).isTrue();
        assertThat(theirs.path("indicators").path("completionRate").isNull()).isTrue();
        assertThat(theirs.path("continueItems")).hasSize(1);

        JsonNode empty = ok(get("/api/v1/entertainment/summary"), null, SignedIn.as(user().getEmail(), "USER"));
        assertThat(empty.path("inProgress").asInt()).isZero();
        assertThat(empty.path("continueItems")).isEmpty();
        assertThat(empty.path("activity")).isEmpty();
        assertThat(empty.path("timeline")).hasSize(20);
    }

    @Test
    void theYearAndTheWholeHistoryGroupByMonthAndByYear() throws Exception {
        december(owner);

        JsonNode year = ok(get("/api/v1/entertainment/summary").param("period", "YEAR"), null, owner);
        assertThat(year.path("timeline")).hasSize(12);
        assertThat(year.path("timeline").get(10).path("episodes").asInt()).isEqualTo(8);
        assertThat(year.path("indicators").path("episodes").asInt()).isEqualTo(14);
        assertThat(year.path("previous").path("from").asString()).isEqualTo("2025-01-01");

        JsonNode all = ok(get("/api/v1/entertainment/summary").param("period", "ALL"), null, owner);
        assertThat(all.path("timeline")).hasSize(1);
        assertThat(all.path("timeline").get(0).path("start").asString()).isEqualTo("2026-01-01");
        assertThat(all.path("previous").isNull()).isTrue();
        assertThat(all.path("indicators").path("watchedMinutes").asLong()).isEqualTo(264 + 192);

        assertThat(send(get("/api/v1/entertainment/summary").param("period", "WEEK"), null, owner).getStatus()).isEqualTo(400);
    }

    @Test
    void theSummaryReadsInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        december(owner);
        long playing = add(MediaType.GAME, Function.identity(), owner);
        created(post(path(playing, "/game-sessions")), "{\"minutes\":30}", owner);
        long few = queries(stats);
        december(owner);
        for (int i = 0; i < 3; i++) {
            long game = add(MediaType.GAME, Function.identity(), owner);
            created(post(path(game, "/game-sessions")), "{\"minutes\":30}", owner);
        }
        long many = queries(stats);
        assertThat(many).isEqualTo(few);
    }

    /** The entries of the December example, plus an anime watched in November and a movie premiering in January. */
    private record December(long movie, long series, long game, long book, long anime, long premiere) {
        boolean owns(long entry) { return List.of(movie, series, game, book, anime, premiere).contains(entry); }
    }

    private December december(RequestPostProcessor as) throws Exception {
        long movie = add(MediaType.MOVIE, i -> runtime(i, 120), as);
        JsonNode watched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", as);
        ok(patch(path(movie, "/cycles/" + watched.path("cycle").path("id").asLong()))
            .header("If-Match", "\"" + watched.path("cycle").path("version").asLong() + "\""), "{\"rating\":8}", as);

        long series = add(MediaType.SERIES, i -> seasons(i, 24, new SeasonInfo(1, 12, 12, null)), as);
        ok(post(path(series, "/episodes")), episodes("2026-12-05", 1, 2, 3, 4, 5, 6), as);

        long game = add(MediaType.GAME, Function.identity(), as);
        created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"playedOn\":\"2026-12-03\"}", as);
        JsonNode played = created(post(path(game, "/game-sessions")), "{\"minutes\":45,\"playedOn\":\"2026-12-06\"}", as);
        ok(patch(path(game, "")).header("If-Match", "\"" + played.path("version").asLong() + "\""), "{\"status\":\"DROPPED\"}", as);

        long book = add(MediaType.BOOK, i -> pages(i, 300), as);
        created(post(path(book, "/reading-sessions")), "{\"startPage\":0,\"endPage\":24,\"readOn\":\"2026-12-07\"}", as);

        long anime = add(MediaType.ANIME, i -> seasons(i, 24, new SeasonInfo(1, 12, 8, LocalDate.of(2026, 12, 27))), as);
        JsonNode caughtUp = ok(post(path(anime, "/episodes")), episodes("2026-11-20", 1, 2, 3, 4, 5, 6, 7, 8), as);
        ok(patch(path(anime, "")).header("If-Match", "\"" + caughtUp.path("version").asLong() + "\""), "{\"pinned\":true}", as);

        long premiere = add(MediaType.MOVIE, i -> premiere(i, LocalDate.of(2027, 1, 10)), as);
        return new December(movie, series, game, book, anime, premiere);
    }

    private long queries(Statistics stats) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(get("/api/v1/entertainment/summary"), null, owner);
        return stats.getPrepareStatementCount();
    }

    private long add(MediaType type, Function<CatalogItem, CatalogItem> change, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, change));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static CatalogItem runtime(CatalogItem i, int minutes) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, minutes,
            List.of(), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem premiere(CatalogItem i, LocalDate on) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, on, on.getYear(), i.images(), List.of(), null, 110,
            List.of(), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem seasons(CatalogItem i, int runtime, SeasonInfo... seasons) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, runtime,
            List.of(seasons), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem pages(CatalogItem i, int pages) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, null,
            List.of(), List.of(), pages, null, null, false, null, List.of());
    }

    private static String episodes(String on, int... numbers) {
        StringBuilder list = new StringBuilder("{\"watchedOn\":\"" + on + "\",\"episodes\":[");
        for (int k = 0; k < numbers.length; k++) list.append(k == 0 ? "" : ",").append("{\"season\":1,\"episode\":").append(numbers[k]).append('}');
        return list.append("]}").toString();
    }

    private static String path(long entry, String suffix) {
        return "/api/v1/entertainment/library/" + entry + suffix;
    }

    private JsonNode ok(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        MockHttpServletResponse response = send(request, body, as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return json.readTree(response.getContentAsString());
    }

    private JsonNode created(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        MockHttpServletResponse response = send(request.header("Idempotency-Key", UUID.randomUUID().toString()), body, as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(201);
        return json.readTree(response.getContentAsString());
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        if (body != null) request.contentType("application/json").content(body);
        return mvc.perform(request.with(as)).andReturn().getResponse();
    }

    private User user() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        return users.save(user);
    }
}
