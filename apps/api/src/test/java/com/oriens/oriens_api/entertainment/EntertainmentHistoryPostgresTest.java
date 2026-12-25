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
import org.springframework.jdbc.core.JdbcTemplate;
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
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #234: the Histórico over the HTTP API with the product's today fixed on 20/12/2026. Corrections recalculate the
 * record's cycle in the same transaction, so the item and the Resumo read the corrected figures right away.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-history-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-history-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentHistoryPostgresTest {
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
    @Autowired JdbcTemplate db;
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
    void removingTheSession24To80LeavesTheBookOnPage24Of336AndTheSummaryFollows() throws Exception {
        long book = add(MediaType.BOOK, i -> pages(i, 320), owner);
        JsonNode first = created(post(path(book, "/reading-sessions")), "{\"startPage\":0,\"endPage\":24,\"readOn\":\"2026-12-05\"}", owner);
        JsonNode cycle = first.path("cycle");
        ok(patch(path(book, "/cycles/" + cycle.path("id").asLong())).header("If-Match", match(cycle.path("version").asLong())),
            "{\"totalPages\":336}", owner);
        JsonNode second = created(post(path(book, "/reading-sessions")), "{\"startPage\":24,\"endPage\":80,\"readOn\":\"2026-12-07\"}", owner);
        assertThat(second.path("progress").path("currentPage").asInt()).isEqualTo(80);
        assertThat(second.path("progress").path("percent").asInt()).isEqualTo(24);
        assertThat(ok(get("/api/v1/entertainment/summary"), null, owner).path("indicators").path("pagesRead").asLong()).isEqualTo(80);

        JsonNode session = find(history(get("/api/v1/entertainment/history"), owner),
            r -> r.path("record").path("type").asString().equals("READING_SESSION") && r.path("record").path("startPage").asInt() == 24);
        MockHttpServletResponse removed = send(delete("/api/v1/entertainment/history/" + session.path("record").path("id").asLong())
            .header("If-Match", match(session.path("cycleVersion").asLong())), null, owner);
        assertThat(removed.getStatus()).isEqualTo(204);

        JsonNode progress = ok(get(path(book, "")), null, owner).path("entry").path("progress");
        assertThat(progress.path("currentPage").asInt()).isEqualTo(24);
        assertThat(progress.path("totalPages").asInt()).isEqualTo(336);
        assertThat(progress.path("percent").asInt()).isEqualTo(7);
        assertThat(progress.path("pagesRead").asInt()).isEqualTo(24);
        JsonNode summary = ok(get("/api/v1/entertainment/summary"), null, owner);
        assertThat(summary.path("indicators").path("pagesRead").asLong()).isEqualTo(24);
        assertThat(summary.path("continueItems").get(0).path("entry").path("progress").path("currentPage").asInt()).isEqualTo(24);
        assertThat(history(get("/api/v1/entertainment/history"), owner))
            .extracting(r -> r.path("record").path("startPage").asInt()).doesNotContain(24);
    }

    @Test
    void theDiaryListsNewestFirstAndFiltersByPeriodTypeAndTitle() throws Exception {
        long series = add(MediaType.SERIES, i -> titled(seasons(i, new SeasonInfo(1, 10, 10, null)), "Ruptura"), owner);
        ok(post(path(series, "/episodes")), episodes("2026-12-04", 1, 2), owner);
        long game = add(MediaType.GAME, i -> titled(i, "Hades II"), owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"platform\":\"PC\",\"playedOn\":\"2026-12-06\"}", owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":45,\"playedOn\":\"2026-11-10\"}", owner);
        long theirs = add(MediaType.GAME, i -> titled(i, "Hades II"), other);
        created(post(path(theirs, "/game-sessions")), "{\"minutes\":30,\"playedOn\":\"2026-12-06\"}", other);

        List<JsonNode> all = history(get("/api/v1/entertainment/history"), owner);
        assertThat(all).extracting(r -> r.path("record").path("occurredOn").asString())
            .as("newest day first").isSortedAccordingTo(Comparator.reverseOrder());
        assertThat(all).extracting(r -> r.path("entryId").asLong()).as("only the owner's records").containsOnly(series, game);
        assertThat(all).extracting(r -> r.path("record").path("type").asString())
            .contains("EPISODE", "GAME_SESSION", "STATUS");
        JsonNode session = find(all, r -> r.path("record").path("minutes").asInt() == 90);
        assertThat(session.path("item").path("title").asString()).isEqualTo("Hades II");
        assertThat(session.path("record").path("platform").asString()).isEqualTo("PC");
        assertThat(session.path("cycleNumber").asInt()).isEqualTo(1);

        List<JsonNode> december = history(get("/api/v1/entertainment/history").param("from", "2026-12-01").param("to", "2026-12-20"), owner);
        assertThat(december).extracting(r -> r.path("record").path("minutes").asInt(0)).doesNotContain(45);
        List<JsonNode> games = history(get("/api/v1/entertainment/history").param("type", "GAME"), owner);
        assertThat(games).extracting(r -> r.path("entryId").asLong()).containsOnly(game);
        List<JsonNode> titled = history(get("/api/v1/entertainment/history").param("q", "rupt"), owner);
        assertThat(titled).extracting(r -> r.path("entryId").asLong()).containsOnly(series);
        assertThat(history(get("/api/v1/entertainment/history").param("q", "100%_"), owner)).isEmpty();

        JsonNode page = ok(get("/api/v1/entertainment/history").param("size", "2"), null, owner);
        assertThat(page.path("content")).hasSize(2);
        assertThat(page.path("totalElements").asLong()).isEqualTo(all.size());
        assertThat(send(get("/api/v1/entertainment/history").param("size", "101"), null, owner).getStatus()).isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/history").param("from", "2026-12-10").param("to", "2026-12-01"), null, owner).getStatus())
            .isEqualTo(400);
    }

    @Test
    void recordsOfAnotherAccountAnswer404AndStayUntouched() throws Exception {
        long game = add(MediaType.GAME, Function.identity(), other);
        created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"playedOn\":\"2026-12-06\"}", other);
        JsonNode theirs = history(get("/api/v1/entertainment/history"), other).getFirst();
        long id = theirs.path("record").path("id").asLong();
        String version = match(theirs.path("cycleVersion").asLong());

        assertThat(send(patch("/api/v1/entertainment/history/" + id).header("If-Match", version), "{\"occurredOn\":\"2026-12-01\"}", owner)
            .getStatus()).isEqualTo(404);
        assertThat(send(delete("/api/v1/entertainment/history/" + id).header("If-Match", version), null, owner).getStatus()).isEqualTo(404);
        assertThat(send(delete("/api/v1/entertainment/history/999999999").header("If-Match", version), null, owner).getStatus()).isEqualTo(404);
        assertThat(history(get("/api/v1/entertainment/history"), owner)).isEmpty();
        assertThat(db.queryForObject("select occurred_on from consumption_record where id = ?", LocalDate.class, id))
            .isEqualTo(LocalDate.of(2026, 12, 6));
        assertThat(ok(get(path(game, "")), null, other).path("entry").path("progress").path("minutesPlayed").asInt()).isEqualTo(90);
    }

    @Test
    void aNewDateMovesTheRecordAcrossTheSummaryAndPullsTheCycleStartBack() throws Exception {
        long series = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 10, 10, null)), owner);
        ok(post(path(series, "/episodes")), episodes("2026-12-04", 1, 2), owner);
        JsonNode episode = find(history(get("/api/v1/entertainment/history"), owner), r -> r.path("record").path("episode").asInt() == 2);
        long id = episode.path("record").path("id").asLong();

        MockHttpServletResponse moved = send(patch("/api/v1/entertainment/history/" + id).header("If-Match", match(episode.path("cycleVersion").asLong())),
            "{\"occurredOn\":\"2026-11-28\"}", owner);
        assertThat(moved.getStatus()).as(moved.getContentAsString()).isEqualTo(200);
        JsonNode view = json.readTree(moved.getContentAsString());
        assertThat(view.path("record").path("occurredOn").asString()).isEqualTo("2026-11-28");
        assertThat(view.path("cycleVersion").asLong()).as("a date change moves the cycle version").isGreaterThan(episode.path("cycleVersion").asLong());
        assertThat(moved.getHeader("ETag")).isEqualTo(match(view.path("cycleVersion").asLong()));

        JsonNode detail = ok(get(path(series, "")), null, owner);
        assertThat(detail.path("entry").path("cycle").path("startedOn").asString()).isEqualTo("2026-11-28");
        assertThat(detail.path("entry").path("progress").path("watchedEpisodes").asInt()).as("progress unchanged").isEqualTo(2);
        assertThat(ok(get("/api/v1/entertainment/summary"), null, owner).path("indicators").path("episodes").asInt()).isEqualTo(1);

        String current = match(view.path("cycleVersion").asLong());
        assertThat(send(patch("/api/v1/entertainment/history/" + id).header("If-Match", current), "{\"occurredOn\":\"2026-12-21\"}", owner)
            .getStatus()).as("a future day").isEqualTo(422);
        assertThat(send(patch("/api/v1/entertainment/history/" + id).header("If-Match", current), "{}", owner).getStatus()).isEqualTo(400);
    }

    @Test
    void aStaleCycleVersionAnswers409AndIfMatchIsRequired() throws Exception {
        long game = add(MediaType.GAME, Function.identity(), owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"playedOn\":\"2026-12-06\"}", owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":45,\"playedOn\":\"2026-12-07\"}", owner);
        List<JsonNode> read = history(get("/api/v1/entertainment/history").param("type", "GAME"), owner);
        JsonNode a = find(read, r -> r.path("record").path("minutes").asInt() == 90);
        JsonNode b = find(read, r -> r.path("record").path("minutes").asInt() == 45);

        assertThat(send(delete("/api/v1/entertainment/history/" + a.path("record").path("id").asLong()), null, owner).getStatus()).isEqualTo(428);
        assertThat(send(patch("/api/v1/entertainment/history/" + a.path("record").path("id").asLong())
            .header("If-Match", match(a.path("cycleVersion").asLong())), "{\"occurredOn\":\"2026-12-05\"}", owner).getStatus()).isEqualTo(200);
        MockHttpServletResponse stale = send(delete("/api/v1/entertainment/history/" + b.path("record").path("id").asLong())
            .header("If-Match", match(b.path("cycleVersion").asLong())), null, owner);
        assertThat(stale.getStatus()).as("the same cycle changed since it was read").isEqualTo(409);
        assertThat(ok(get(path(game, "")), null, owner).path("entry").path("progress").path("minutesPlayed").asInt()).isEqualTo(135);
    }

    @Test
    void stateAndRatingRecordsAreTheCycleTrailAndCannotBeCorrected() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        JsonNode watched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        ok(patch(path(movie, "/cycles/" + watched.path("cycle").path("id").asLong()))
            .header("If-Match", match(watched.path("cycle").path("version").asLong())), "{\"rating\":8}", owner);
        List<JsonNode> rows = history(get("/api/v1/entertainment/history"), owner);
        assertThat(rows).extracting(r -> r.path("record").path("type").asString()).contains("WATCH", "STATUS", "RATING");

        for (String type : List.of("STATUS", "RATING")) {
            JsonNode trail = find(rows, r -> r.path("record").path("type").asString().equals(type));
            MockHttpServletResponse refused = send(delete("/api/v1/entertainment/history/" + trail.path("record").path("id").asLong())
                .header("If-Match", match(trail.path("cycleVersion").asLong())), null, owner);
            assertThat(refused.getStatus()).isEqualTo(422);
            assertThat(refused.getContentAsString()).contains("RECORD_NOT_EDITABLE");
        }
    }

    @Test
    void concurrentRemovalsWithTheSameVersionLetOnlyOneThrough() throws Exception {
        long game = add(MediaType.GAME, Function.identity(), owner);
        for (int minutes : new int[] {30, 40, 50, 60})
            created(post(path(game, "/game-sessions")), "{\"minutes\":" + minutes + ",\"playedOn\":\"2026-12-06\"}", owner);
        List<JsonNode> sessions = history(get("/api/v1/entertainment/history").param("type", "GAME"), owner).stream()
            .filter(r -> r.path("record").path("type").asString().equals("GAME_SESSION")).toList();
        ExecutorService pool = Executors.newFixedThreadPool(sessions.size());
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (JsonNode s : sessions)
            results.add(pool.submit(() -> {
                start.await();
                return send(delete("/api/v1/entertainment/history/" + s.path("record").path("id").asLong())
                    .header("If-Match", match(s.path("cycleVersion").asLong())), null, owner).getStatus();
            }));
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> result : results) statuses.add(result.get(30, TimeUnit.SECONDS));
        pool.shutdown();

        assertThat(statuses).containsOnly(204, 409);
        assertThat(statuses).filteredOn(s -> s == 204).hasSize(1);
        int minutes = ok(get(path(game, "")), null, owner).path("entry").path("progress").path("minutesPlayed").asInt();
        assertThat(minutes).as("progress matches the three sessions left").isEqualTo(db.queryForObject(
            "select sum(minutes) from consumption_record r join consumption_cycle c on c.id = r.cycle_id where c.entry_id = ?",
            Integer.class, game));
        assertThat(minutes).isIn(150, 140, 130, 120);
    }

    @Test
    void aPageReadsInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long game = add(MediaType.GAME, Function.identity(), owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":30}", owner);
        long few = queries(stats);
        for (MediaType type : List.of(MediaType.BOOK, MediaType.MOVIE, MediaType.GAME)) {
            long entry = add(type, i -> pages(i, 100), owner);
            if (type == MediaType.BOOK) created(post(path(entry, "/reading-sessions")), "{\"startPage\":0,\"endPage\":10}", owner);
            if (type == MediaType.MOVIE) ok(post(path(entry, "/watch")), "{}", owner);
            if (type == MediaType.GAME) created(post(path(entry, "/game-sessions")), "{\"minutes\":20}", owner);
        }
        long many = queries(stats);
        assertThat(many).isEqualTo(few);
    }

    private long queries(Statistics stats) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(get("/api/v1/entertainment/history"), null, owner);
        return stats.getPrepareStatementCount();
    }

    private List<JsonNode> history(MockHttpServletRequestBuilder request, RequestPostProcessor as) throws Exception {
        List<JsonNode> rows = new ArrayList<>();
        ok(request, null, as).path("content").forEach(rows::add);
        return rows;
    }

    private static JsonNode find(List<JsonNode> rows, Predicate<JsonNode> test) {
        return rows.stream().filter(test).findFirst().orElseThrow();
    }

    private long add(MediaType type, Function<CatalogItem, CatalogItem> change, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, change));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static CatalogItem titled(CatalogItem i, String title) {
        return new CatalogItem(i.ref(), i.type(), title, null, null, null, 2026, i.images(), List.of(), null, i.runtimeMinutes(),
            i.seasons(), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem seasons(CatalogItem i, SeasonInfo... seasons) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, 24,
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

    private static String match(long version) {
        return "\"" + version + "\"";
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
