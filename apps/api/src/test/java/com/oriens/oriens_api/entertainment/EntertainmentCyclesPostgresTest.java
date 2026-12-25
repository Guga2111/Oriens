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
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Function;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #235: Reassistir, Rejogar and Reler over the HTTP API with the product's today fixed on 20/12/2026. A new cycle
 * starts from zero, each cycle keeps its own rating and the card shows the most recent rating given.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-cycles-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-cycles-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentCyclesPostgresTest {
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
    void aMovieWatchedWithAnEightAndRewatchedWithATenKeepsBothRatingsAndTheCardShowsTen() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        JsonNode first = rate(ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner), 8);

        JsonNode rewatch = ok(post(path(movie, "/cycles")).header("If-Match", match(first.path("version").asLong())), null, owner);
        assertThat(rewatch.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(rewatch.path("cycle").path("number").asInt()).isEqualTo(2);
        assertThat(rewatch.path("cycle").path("startedOn").asString()).isEqualTo("2026-12-20");
        assertThat(rewatch.path("cycle").path("rating").isNull()).isTrue();
        assertThat(rewatch.path("progress").path("watched").asBoolean()).as("the new cycle starts from zero").isFalse();
        assertThat(rewatch.path("rating").asInt()).as("not rated yet: the card keeps the 8").isEqualTo(8);
        assertThat(listed(movie, get("/api/v1/entertainment/library").param("ratingMin", "8")).path("rating").asInt()).isEqualTo(8);

        JsonNode second = rate(ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-19\"}", owner), 10);
        assertThat(second.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(second.path("rating").asInt()).isEqualTo(10);

        JsonNode detail = ok(get(path(movie, "")), null, owner);
        assertThat(detail.path("cycles")).extracting(c -> c.path("number").asInt()).containsExactly(1, 2);
        assertThat(detail.path("cycles")).extracting(c -> c.path("rating").asInt()).containsExactly(8, 10);
        assertThat(detail.path("cycles")).extracting(c -> c.path("finishedOn").asString()).containsExactly("2026-12-02", "2026-12-19");
        assertThat(detail.path("entry").path("rating").asInt()).isEqualTo(10);
        assertThat(listed(movie, get("/api/v1/entertainment/library")).path("rating").asInt()).as("the card").isEqualTo(10);
        assertThat(listed(movie, get("/api/v1/entertainment/library").param("ratingMin", "10")).path("id").asLong()).isEqualTo(movie);
        assertThat(ok(get("/api/v1/entertainment/library").param("ratingMax", "9"), null, owner).path("content")).isEmpty();
    }

    @Test
    void aNewCycleIsRefusedWhileTheLatestIsUnderWayAndARepeatedCallOpensNoSecondOne() throws Exception {
        long game = add(MediaType.GAME, Function.identity(), owner);
        JsonNode added = ok(get(path(game, "")), null, owner).path("entry");
        MockHttpServletResponse none = send(post(path(game, "/cycles")).header("If-Match", match(added.path("version").asLong())), null, owner);
        assertThat(none.getStatus()).as("no cycle yet").isEqualTo(422);
        assertThat(none.getContentAsString()).contains("CYCLE_NOT_STARTED");

        JsonNode playing = created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"playedOn\":\"2026-12-10\"}", owner);
        MockHttpServletResponse underWay = send(post(path(game, "/cycles")).header("If-Match", match(playing.path("version").asLong())), null, owner);
        assertThat(underWay.getStatus()).isEqualTo(409);
        assertThat(underWay.getContentAsString()).contains("CYCLE_IN_PROGRESS");
        assertThat(send(post(path(game, "/cycles")), null, owner).getStatus()).as("If-Match is required").isEqualTo(428);

        JsonNode done = ok(patch(path(game, "")).header("If-Match", match(playing.path("version").asLong())),
            "{\"status\":\"COMPLETED\",\"completionType\":\"MAIN\"}", owner);
        String version = match(done.path("version").asLong());
        JsonNode replay = ok(post(path(game, "/cycles")).header("If-Match", version), null, owner);
        assertThat(replay.path("progress").path("minutesPlayed").asInt()).as("Rejogar starts from zero").isZero();
        MockHttpServletResponse again = send(post(path(game, "/cycles")).header("If-Match", version), null, owner);
        assertThat(again.getStatus()).as("the same call again").isEqualTo(409);
        assertThat(cycles(game)).isEqualTo(2);
        MockHttpServletResponse fresh = send(post(path(game, "/cycles")).header("If-Match", match(replay.path("version").asLong())), null, owner);
        assertThat(fresh.getStatus()).as("cycle 2 is under way").isEqualTo(409);
        assertThat(cycles(game)).isEqualTo(2);

        created(post(path(game, "/game-sessions")), "{\"minutes\":30,\"playedOn\":\"2026-12-20\"}", owner);
        JsonNode detail = ok(get(path(game, "")), null, owner);
        assertThat(detail.path("entry").path("progress").path("minutesPlayed").asInt()).isEqualTo(30);
        assertThat(detail.path("cycles")).extracting(c -> c.path("minutesPlayed").asInt()).containsExactly(90, 30);
        assertThat(detail.path("records")).extracting(r -> r.path("minutes").asInt(0)).doesNotContain(90);
    }

    @Test
    void concurrentRewatchesWithTheSameVersionOpenExactlyOneCycle() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        String version = match(ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner).path("version").asLong());
        List<Integer> statuses = parallel(8, () -> send(post(path(movie, "/cycles")).header("If-Match", version), null, owner).getStatus());

        assertThat(statuses).containsOnly(200, 409);
        assertThat(statuses).filteredOn(s -> s == 200).hasSize(1);
        assertThat(cycles(movie)).isEqualTo(2);
        assertThat(ok(get(path(movie, "")), null, owner).path("entry").path("status").asString()).isEqualTo("IN_PROGRESS");
    }

    @Test
    void aRewatchedSeriesStartsTheChecklistFromZeroAndABookFromPageZeroOfTheSameEdition() throws Exception {
        long series = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 3, 3, null)), owner);
        JsonNode finished = ok(post(path(series, "/episodes")), episodes("2026-12-04", 1, 2, 3), owner);
        assertThat(finished.path("status").asString()).isEqualTo("COMPLETED");
        JsonNode rewatch = ok(post(path(series, "/cycles")).header("If-Match", match(finished.path("version").asLong())), null, owner);
        assertThat(rewatch.path("progress").path("watchedEpisodes").asInt()).isZero();
        assertThat(rewatch.path("nextEpisode").path("episode").asInt()).isEqualTo(1);
        assertThat(ok(get(path(series, "")), null, owner).path("records")).extracting(r -> r.path("type").asString())
            .as("the new cycle's trail only").containsExactly("STATUS");
        JsonNode marked = ok(post(path(series, "/episodes")), episodes("2026-12-20", 1), owner);
        assertThat(marked.path("progress").path("watchedEpisodes").asInt()).isEqualTo(1);
        assertThat(marked.path("cycle").path("number").asInt()).isEqualTo(2);

        long book = add(MediaType.BOOK, i -> pages(i, 320), owner);
        JsonNode read = created(post(path(book, "/reading-sessions")), "{\"startPage\":0,\"endPage\":24,\"readOn\":\"2026-12-05\"}", owner);
        JsonNode edition = ok(patch(path(book, "/cycles/" + read.path("cycle").path("id").asLong()))
            .header("If-Match", match(read.path("cycle").path("version").asLong())), "{\"totalPages\":336}", owner);
        JsonNode dropped = ok(patch(path(book, "")).header("If-Match", match(edition.path("version").asLong())), "{\"status\":\"DROPPED\"}", owner);
        JsonNode reread = ok(post(path(book, "/cycles")).header("If-Match", match(dropped.path("version").asLong())), null, owner);
        assertThat(reread.path("progress").path("currentPage").asInt()).isZero();
        assertThat(reread.path("progress").path("totalPages").asInt()).as("the edition carries over").isEqualTo(336);
        assertThat(reread.path("cycle").path("number").asInt()).isEqualTo(2);
    }

    @Test
    void theSummaryAndTheHistoryCountEveryCycle() throws Exception {
        long movie = add(MediaType.MOVIE, i -> runtime(i, 100), owner);
        JsonNode first = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        ok(post(path(movie, "/cycles")).header("If-Match", match(first.path("version").asLong())), null, owner);
        ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-19\"}", owner);

        JsonNode indicators = ok(get("/api/v1/entertainment/summary"), null, owner).path("indicators");
        assertThat(indicators.path("completed").asInt()).isEqualTo(2);
        assertThat(indicators.path("watchedMinutes").asLong()).isEqualTo(200);
        List<JsonNode> history = new ArrayList<>();
        ok(get("/api/v1/entertainment/history"), null, owner).path("content").forEach(history::add);
        assertThat(history).filteredOn(r -> r.path("record").path("type").asString().equals("WATCH"))
            .extracting(r -> r.path("cycleNumber").asInt()).containsExactlyInAnyOrder(1, 2);
    }

    @Test
    void discardingTheRewatchRestoresThePreviousCycleAndDropsItsRecordsFromTheHistoryAndSummary() throws Exception {
        long game = add(MediaType.GAME, Function.identity(), owner);
        JsonNode played = created(post(path(game, "/game-sessions")), "{\"minutes\":90,\"playedOn\":\"2026-12-02\"}", owner);
        JsonNode done = rate(ok(patch(path(game, "")).header("If-Match", match(played.path("version").asLong())),
            "{\"status\":\"COMPLETED\",\"completionType\":\"FULL\"}", owner), 7);
        JsonNode replay = ok(post(path(game, "/cycles")).header("If-Match", match(done.path("version").asLong())), null, owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":45,\"playedOn\":\"2026-12-19\"}", owner);
        JsonNode current = ok(get(path(game, "")), null, owner).path("entry");
        long cycle = replay.path("cycle").path("id").asLong();

        assertThat(send(delete(path(game, "/cycles/" + cycle)), null, owner).getStatus()).isEqualTo(428);
        assertThat(send(delete(path(game, "/cycles/" + cycle)).header("If-Match", match(done.path("version").asLong())), null, owner)
            .getStatus()).as("the version read before Rejogar").isEqualTo(409);
        MockHttpServletResponse discarded = send(delete(path(game, "/cycles/" + cycle))
            .header("If-Match", match(current.path("version").asLong())), null, owner);
        assertThat(discarded.getStatus()).as(discarded.getContentAsString()).isEqualTo(200);
        JsonNode back = json.readTree(discarded.getContentAsString());
        assertThat(discarded.getHeader("ETag")).isEqualTo(match(back.path("version").asLong()));
        assertThat(back.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(back.path("cycle").path("number").asInt()).isEqualTo(1);
        assertThat(back.path("cycle").path("completionType").asString()).isEqualTo("FULL");
        assertThat(back.path("progress").path("minutesPlayed").asInt()).isEqualTo(90);
        assertThat(back.path("rating").asInt()).isEqualTo(7);

        assertThat(cycles(game)).isEqualTo(1);
        assertThat(db.queryForObject("select count(*) from consumption_record where cycle_id = ?", Integer.class, cycle)).isZero();
        assertThat(ok(get("/api/v1/entertainment/summary"), null, owner).path("indicators").path("playedMinutes").asLong()).isEqualTo(90);
        List<JsonNode> history = new ArrayList<>();
        ok(get("/api/v1/entertainment/history"), null, owner).path("content").forEach(history::add);
        assertThat(history).extracting(r -> r.path("cycleNumber").asInt()).containsOnly(1);
    }

    @Test
    void onlyTheLatestCycleAboveTheFirstCanBeDiscarded() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        JsonNode watched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        long first = watched.path("cycle").path("id").asLong();
        MockHttpServletResponse firstRefused = send(delete(path(movie, "/cycles/" + first))
            .header("If-Match", match(watched.path("version").asLong())), null, owner);
        assertThat(firstRefused.getStatus()).isEqualTo(422);
        assertThat(firstRefused.getContentAsString()).contains("CYCLE_NOT_DISCARDABLE");

        JsonNode second = ok(post(path(movie, "/cycles")).header("If-Match", match(watched.path("version").asLong())), null, owner);
        JsonNode rewatched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-19\"}", owner);
        JsonNode third = ok(post(path(movie, "/cycles")).header("If-Match", match(rewatched.path("version").asLong())), null, owner);
        MockHttpServletResponse notLatest = send(delete(path(movie, "/cycles/" + second.path("cycle").path("id").asLong()))
            .header("If-Match", match(third.path("version").asLong())), null, owner);
        assertThat(notLatest.getStatus()).isEqualTo(422);
        assertThat(notLatest.getContentAsString()).contains("CYCLE_NOT_LATEST");
        assertThat(cycles(movie)).isEqualTo(3);
    }

    @Test
    void concurrentDiscardsWithTheSameVersionLetOnlyOneThrough() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        JsonNode watched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        JsonNode second = ok(post(path(movie, "/cycles")).header("If-Match", match(watched.path("version").asLong())), null, owner);
        JsonNode rewatched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-19\"}", owner);
        JsonNode third = ok(post(path(movie, "/cycles")).header("If-Match", match(rewatched.path("version").asLong())), null, owner);
        String version = match(third.path("version").asLong());
        long cycle = third.path("cycle").path("id").asLong();

        List<Integer> statuses = parallel(6, () -> send(delete(path(movie, "/cycles/" + cycle)).header("If-Match", version), null, owner).getStatus());
        assertThat(statuses).filteredOn(s -> s == 200).hasSize(1);
        assertThat(statuses).filteredOn(s -> s != 200).allMatch(s -> s == 404 || s == 409);
        assertThat(cycles(movie)).as("cycle 2 survives").isEqualTo(2);
        assertThat(ok(get(path(movie, "")), null, owner).path("entry").path("cycle").path("id").asLong())
            .isEqualTo(second.path("cycle").path("id").asLong());
    }

    @Test
    void anotherAccountGets404OnTheCycleRoutesAndTheOwnersCyclesStayIntact() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), other);
        JsonNode watched = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", other);
        JsonNode second = ok(post(path(movie, "/cycles")).header("If-Match", match(watched.path("version").asLong())), null, other);
        String version = match(second.path("version").asLong());
        long cycle = second.path("cycle").path("id").asLong();
        long mine = add(MediaType.MOVIE, Function.identity(), owner);
        String myVersion = match(ok(post(path(mine, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner).path("version").asLong());

        assertThat(send(post(path(movie, "/cycles")).header("If-Match", version), null, owner).getStatus()).isEqualTo(404);
        assertThat(send(delete(path(movie, "/cycles/" + cycle)).header("If-Match", version), null, owner).getStatus()).isEqualTo(404);
        assertThat(send(delete(path(mine, "/cycles/" + cycle)).header("If-Match", myVersion), null, owner).getStatus())
            .as("their cycle under my entry").isEqualTo(404);
        assertThat(send(post(path(999_999_999L, "/cycles")).header("If-Match", version), null, owner).getStatus()).isEqualTo(404);
        assertThat(send(delete(path(movie, "/cycles/999999999")).header("If-Match", version), null, other).getStatus()).isEqualTo(404);
        assertThat(cycles(movie)).isEqualTo(2);
        assertThat(cycles(mine)).isEqualTo(1);
        assertThat(ok(get(path(movie, "")), null, other).path("entry").path("version").asLong()).isEqualTo(second.path("version").asLong());
    }

    @Test
    void theListRatingAndTheDetailCyclesReadInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long movie = rewatchedAfterAnEight();
        long one = queries(stats, get("/api/v1/entertainment/library"));
        long detailOne = queries(stats, get(path(movie, "")));
        for (int k = 0; k < 4; k++) rewatchedAfterAnEight();
        JsonNode next = ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-19\"}", owner);
        ok(post(path(movie, "/cycles")).header("If-Match", match(next.path("version").asLong())), null, owner);

        assertThat(queries(stats, get("/api/v1/entertainment/library"))).isEqualTo(one);
        assertThat(queries(stats, get(path(movie, "")))).as("three cycles read like two").isEqualTo(detailOne);
        assertThat(ok(get("/api/v1/entertainment/library"), null, owner).path("content"))
            .extracting(e -> e.path("rating").asInt()).containsOnly(8);
    }

    private long rewatchedAfterAnEight() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity(), owner);
        JsonNode rated = rate(ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner), 8);
        ok(post(path(movie, "/cycles")).header("If-Match", match(rated.path("version").asLong())), null, owner);
        return movie;
    }

    private long queries(Statistics stats, MockHttpServletRequestBuilder request) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(request, null, owner);
        return stats.getPrepareStatementCount();
    }

    private JsonNode rate(JsonNode entry, int rating) throws Exception {
        JsonNode cycle = entry.path("cycle");
        return ok(patch(path(entry.path("id").asLong(), "/cycles/" + cycle.path("id").asLong()))
            .header("If-Match", match(cycle.path("version").asLong())), "{\"rating\":" + rating + "}", owner);
    }

    private JsonNode listed(long entry, MockHttpServletRequestBuilder request) throws Exception {
        for (JsonNode row : ok(request, null, owner).path("content")) if (row.path("id").asLong() == entry) return row;
        throw new AssertionError("entry " + entry + " not listed");
    }

    private int cycles(long entry) {
        return db.queryForObject("select count(*) from consumption_cycle where entry_id = ?", Integer.class, entry);
    }

    private static List<Integer> parallel(int calls, Callable<Integer> call) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(calls);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int k = 0; k < calls; k++)
            results.add(pool.submit(() -> {
                start.await();
                return call.call();
            }));
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> result : results) statuses.add(result.get(30, TimeUnit.SECONDS));
        pool.shutdown();
        return statuses;
    }

    private long add(MediaType type, Function<CatalogItem, CatalogItem> change, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, change));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static CatalogItem seasons(CatalogItem i, SeasonInfo... seasons) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, 24,
            List.of(seasons), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem pages(CatalogItem i, int pages) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, null,
            List.of(), List.of(), pages, null, null, false, null, List.of());
    }

    private static CatalogItem runtime(CatalogItem i, int minutes) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, minutes,
            List.of(), List.of(), null, null, null, false, null, List.of());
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
