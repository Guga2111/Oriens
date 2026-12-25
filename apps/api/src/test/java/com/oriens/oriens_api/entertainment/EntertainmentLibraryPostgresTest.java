package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import com.oriens.oriens_api.entertainment.domain.BookOffer;
import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.EpisodeInfo;
import com.oriens.oriens_api.entertainment.domain.GameStore;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.domain.RelatedContent;
import com.oriens.oriens_api.entertainment.domain.RelatedWork;
import com.oriens.oriens_api.entertainment.domain.SeasonInfo;
import com.oriens.oriens_api.entertainment.domain.StoreLink;
import com.oriens.oriens_api.entertainment.domain.TimeToBeat;
import com.oriens.oriens_api.entertainment.domain.Trailer;
import com.oriens.oriens_api.entertainment.domain.WatchOffer;
import com.oriens.oriens_api.entertainment.domain.WatchOptions;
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

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Function;
import java.util.stream.Stream;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #224: library entries, cycles and records over the fake catalog, with the product's today fixed on 20/03/2026.
 * Each example of the spec's Tracking section is reproduced through the HTTP API.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-library-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-library-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentLibraryPostgresTest {
    @TestConfiguration
    static class Setup {
        @Bean FakeCatalogProvider fakeMedia() { return new FakeCatalogProvider("fake-media"); }
        /** 20/03/2026, 12:00 in America/Recife. */
        @Bean @Primary Clock fixedClock() { return Clock.fixed(Instant.parse("2026-03-20T15:00:00Z"), ZoneOffset.UTC); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired FakeCatalogProvider media;
    @Autowired EntityManagerFactory emf;
    @Autowired CatalogRenewal renewal;

    private RequestPostProcessor owner;
    private RequestPostProcessor other;
    private Long ownerId;

    @BeforeEach
    void setup() {
        User first = user();
        ownerId = first.getId();
        owner = SignedIn.as(first.getEmail(), "USER");
        other = SignedIn.as(user().getEmail(), "USER");
    }

    @Test
    void frierenSecondSeasonIsFiveOfTenAndTheTenthEpisodeCompletesTheCycle() throws Exception {
        JsonNode entry = add(MediaType.ANIME, i -> seasons(i, new SeasonInfo(0, 2, 2, null), new SeasonInfo(1, 10, 10, null)));
        long id = entry.path("id").asLong();
        assertThat(entry.path("status").asString()).isEqualTo("PLANNED");
        assertThat(entry.path("cycle").isNull()).as("a new entry has no cycle").isTrue();

        JsonNode upToFour = ok(post(path(id, "/episodes")), episodes(1, 1, 2, 3, 4), owner);
        JsonNode next = upToFour.path("nextEpisode");
        assertThat(next.path("season").asInt()).isEqualTo(1);
        assertThat(next.path("episode").asInt()).isEqualTo(5);
        JsonNode five = ok(post(path(id, "/episodes")), episodes(next.path("season").asInt(), next.path("episode").asInt()), owner);

        assertThat(five.path("progress").path("watchedEpisodes").asInt()).isEqualTo(5);
        assertThat(five.path("progress").path("releasedEpisodes").asInt()).isEqualTo(10);
        assertThat(five.path("progress").path("totalEpisodes").asInt()).isEqualTo(10);
        assertThat(five.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(five.path("cycle").path("number").asInt()).isEqualTo(1);
        assertThat(five.path("cycle").path("startedOn").asString()).isEqualTo("2026-03-20");

        JsonNode special = ok(post(path(id, "/episodes")), episodes(0, 1), owner);
        assertThat(special.path("progress").path("watchedEpisodes").asInt()).as("specials never count").isEqualTo(5);

        JsonNode done = ok(post(path(id, "/episodes")), episodes(1, 6, 7, 8, 9, 10), owner);
        assertThat(done.path("progress").path("watchedEpisodes").asInt()).isEqualTo(10);
        assertThat(done.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(done.path("cycle").path("status").asString()).isEqualTo("COMPLETED");
        assertThat(done.path("cycle").path("finishedOn").asString()).isEqualTo("2026-03-20");
        assertThat(done.path("nextEpisode").isNull()).isTrue();
        assertThat(db.queryForList("select to_status from consumption_record where cycle_id = ? and type = 'STATUS' order by id",
            String.class, done.path("cycle").path("id").asLong())).containsExactly("IN_PROGRESS", "COMPLETED");
    }

    @Test
    void airingSeriesCaughtUpIsAwaitingReleaseAndRefusesUnreleasedEpisodes() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 27)))).path("id").asLong();

        JsonNode eight = ok(post(path(id, "/episodes")), episodes(1, 1, 2, 3, 4, 5, 6, 7, 8), owner);

        assertThat(eight.path("progress").path("watchedEpisodes").asInt()).isEqualTo(8);
        assertThat(eight.path("progress").path("totalEpisodes").asInt()).isEqualTo(12);
        assertThat(eight.path("awaitingRelease").asBoolean()).isTrue();
        assertThat(eight.path("status").asString()).as("not finished while episodes are coming").isEqualTo("IN_PROGRESS");
        MockHttpServletResponse unreleased = send(post(path(id, "/episodes")), episodes(1, 9), owner);
        assertThat(unreleased.getStatus()).isEqualTo(422);
        assertThat(code(unreleased)).isEqualTo("EPISODE_NOT_RELEASED");
        assertThat(records(id, "EPISODE")).isEqualTo(8);
    }

    @Test
    void markingTheSameEpisodeAgainDoesNotDuplicateAndAnUnmarkedOneIsNext() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 10, 10, null))).path("id").asLong();
        ok(post(path(id, "/episodes")), episodes(1, 1, 2, 3, 4, 5), owner);

        JsonNode again = ok(post(path(id, "/episodes")), episodes(1, 1, 2), owner);
        assertThat(again.path("progress").path("watchedEpisodes").asInt()).isEqualTo(5);
        assertThat(records(id, "EPISODE")).isEqualTo(5);

        JsonNode unmarked = ok(delete(path(id, "/episodes/1/3")), null, owner);
        assertThat(unmarked.path("progress").path("watchedEpisodes").asInt()).isEqualTo(4);
        assertThat(unmarked.path("nextEpisode").path("episode").asInt()).isEqualTo(3);
        assertThat(ok(delete(path(id, "/episodes/1/3")), null, owner).path("progress").path("watchedEpisodes").asInt())
            .as("unmarking twice is harmless").isEqualTo(4);
    }

    @Test
    void concurrentMarksOfOneEpisodeKeepOneRecord() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 10, 10, null))).path("id").asLong();
        int calls = 6;
        ExecutorService pool = Executors.newFixedThreadPool(calls);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < calls; i++)
            results.add(pool.submit(() -> { start.await(); return send(post(path(id, "/episodes")), episodes(1, 1), owner).getStatus(); }));
        start.countDown();
        for (Future<Integer> result : results) assertThat(result.get(30, TimeUnit.SECONDS)).isEqualTo(200);
        pool.shutdown();
        assertThat(records(id, "EPISODE")).isEqualTo(1);
        assertThat(db.queryForObject("select count(*) from consumption_cycle where entry_id = ?", Integer.class, id)).isEqualTo(1);
    }

    @Test
    void gameSessionsAddUpToTwoHoursFifteenWithoutAPercentage() throws Exception {
        long id = add(MediaType.GAME, Function.identity()).path("id").asLong();
        String key = UUID.randomUUID().toString();

        JsonNode first = created(post(path(id, "/game-sessions")), "{\"minutes\":90,\"platform\":\"PC\"}", key, owner);
        JsonNode replay = created(post(path(id, "/game-sessions")), "{\"minutes\":90,\"platform\":\"PC\"}", key, owner);
        JsonNode second = created(post(path(id, "/game-sessions")), "{\"minutes\":45}", UUID.randomUUID().toString(), owner);

        assertThat(replay.path("progress").path("minutesPlayed").asInt()).isEqualTo(first.path("progress").path("minutesPlayed").asInt());
        assertThat(second.path("progress").path("minutesPlayed").asInt()).isEqualTo(135);
        assertThat(second.path("progress").path("percent").isNull()).isTrue();
        assertThat(second.path("status").asString()).as("games only complete by hand").isEqualTo("IN_PROGRESS");
        assertThat(records(id, "GAME_SESSION")).isEqualTo(2);
        MockHttpServletResponse reused = send(post(path(id, "/game-sessions")).header("Idempotency-Key", key), "{\"minutes\":30}", owner);
        assertThat(reused.getStatus()).isEqualTo(409);
        assertThat(code(reused)).isEqualTo("IDEMPOTENCY_CONFLICT");
        assertThat(send(post(path(id, "/game-sessions")), "{\"minutes\":30}", owner).getStatus()).as("Idempotency-Key is required").isEqualTo(428);

        long version = second.path("version").asLong();
        MockHttpServletResponse noType = send(patch(path(id, "")).header("If-Match", etag(version)), "{\"status\":\"COMPLETED\"}", owner);
        assertThat(noType.getStatus()).isEqualTo(400);
        JsonNode completed = ok(patch(path(id, "")).header("If-Match", etag(version)), "{\"status\":\"COMPLETED\",\"completionType\":\"MAIN\"}", owner);
        assertThat(completed.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(completed.path("cycle").path("completionType").asString()).isEqualTo("MAIN");
        JsonNode full = ok(patch(path(id, "/cycles/" + completed.path("cycle").path("id").asLong()))
            .header("If-Match", etag(completed.path("cycle").path("version").asLong())), "{\"completionType\":\"FULL\"}", owner);
        assertThat(full.path("cycle").path("completionType").asString()).isEqualTo("FULL");
    }

    @Test
    void bookPageIsEightyOfThreeThirtySixAndTwentyFourAfterTheCorrection() throws Exception {
        long id = add(MediaType.BOOK, i -> pages(i, 320)).path("id").asLong();
        JsonNode started = created(post(path(id, "/reading-sessions")), "{\"startPage\":0,\"endPage\":24}", UUID.randomUUID().toString(), owner);
        assertThat(started.path("cycle").path("totalPages").asInt()).as("the cycle starts with the source's page count").isEqualTo(320);

        JsonNode edition = ok(patch(path(id, "/cycles/" + started.path("cycle").path("id").asLong()))
            .header("If-Match", etag(started.path("cycle").path("version").asLong())), "{\"totalPages\":336}", owner);
        JsonNode eighty = created(post(path(id, "/reading-sessions")), "{\"startPage\":24,\"endPage\":80}", UUID.randomUUID().toString(), owner);

        assertThat(edition.path("progress").path("totalPages").asInt()).isEqualTo(336);
        assertThat(eighty.path("progress").path("currentPage").asInt()).isEqualTo(80);
        assertThat(eighty.path("progress").path("totalPages").asInt()).isEqualTo(336);
        assertThat(eighty.path("progress").path("percent").asInt()).isEqualTo(24);
        assertThat(eighty.path("progress").path("pagesRead").asInt()).isEqualTo(80);

        long session = db.queryForObject("select r.id from consumption_record r join consumption_cycle c on c.id = r.cycle_id"
            + " where c.entry_id = ? and r.type = 'READING_SESSION' and r.end_page = 80", Long.class, id);
        JsonNode corrected = ok(delete(path(id, "/records/" + session)), null, owner);
        assertThat(corrected.path("progress").path("currentPage").asInt()).isEqualTo(24);
        assertThat(corrected.path("progress").path("percent").asInt()).isEqualTo(7);
        assertThat(corrected.path("progress").path("pagesRead").asInt()).isEqualTo(24);

        MockHttpServletResponse beyond = send(post(path(id, "/reading-sessions")).header("Idempotency-Key", UUID.randomUUID().toString()),
            "{\"startPage\":24,\"endPage\":337}", owner);
        assertThat(code(beyond)).isEqualTo("PAGE_OUT_OF_RANGE");
        JsonNode last = created(post(path(id, "/reading-sessions")), "{\"startPage\":24,\"endPage\":336}", UUID.randomUUID().toString(), owner);
        assertThat(last.path("status").asString()).as("the last page completes the book").isEqualTo("COMPLETED");
    }

    /** Task #228: a source book may have no cover and no page count; the reader types the edition's total in. */
    @Test
    void aBookWithoutCoverOrPageCountIsTrackedAndItsTotalIsTypedIn() throws Exception {
        JsonNode added = add(MediaType.BOOK, i -> new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2023,
            ImageSet.NONE, List.of(), null, null, List.of(), List.of(), null, null, null, false, null, List.of()));
        long id = added.path("id").asLong();
        assertThat(added.path("item").path("images").path("cover").isNull()).as("the UI shows the placeholder").isTrue();
        assertThat(added.path("item").path("pageCount").isNull()).isTrue();

        JsonNode started = created(post(path(id, "/reading-sessions")), "{\"startPage\":0,\"endPage\":24}", UUID.randomUUID().toString(), owner);
        assertThat(started.path("cycle").path("totalPages").isNull()).isTrue();
        assertThat(started.path("progress").path("currentPage").asInt()).isEqualTo(24);
        assertThat(started.path("progress").path("percent").isNull()).as("no total, no percent").isTrue();

        JsonNode typed = ok(patch(path(id, "/cycles/" + started.path("cycle").path("id").asLong()))
            .header("If-Match", etag(started.path("cycle").path("version").asLong())), "{\"totalPages\":240}", owner);
        assertThat(typed.path("cycle").path("totalPages").asInt()).isEqualTo(240);
        assertThat(typed.path("progress").path("totalPages").asInt()).isEqualTo(240);
        assertThat(typed.path("progress").path("percent").asInt()).isEqualTo(10);
    }

    @Test
    void watchingAMovieCompletesItOnce() throws Exception {
        long id = add(MediaType.MOVIE, Function.identity()).path("id").asLong();

        JsonNode watched = ok(post(path(id, "/watch")), "{\"watchedOn\":\"2026-03-18\"}", owner);
        ok(post(path(id, "/watch")), "{}", owner);

        assertThat(watched.path("progress").path("watched").asBoolean()).isTrue();
        assertThat(watched.path("status").asString()).isEqualTo("COMPLETED");
        assertThat(watched.path("cycle").path("startedOn").asString()).isEqualTo("2026-03-18");
        assertThat(watched.path("cycle").path("finishedOn").asString()).isEqualTo("2026-03-18");
        assertThat(records(id, "WATCH")).isEqualTo(1);
        assertThat(code(send(post(path(id, "/watch")), "{\"watchedOn\":\"2026-03-21\"}", owner))).isEqualTo("DATE_IN_FUTURE");
        assertThat(code(send(post(path(id, "/episodes")), episodes(1, 1), owner))).isEqualTo("WRONG_MEDIA_TYPE");
    }

    @Test
    void stateFavoritePinRatingAndNotesFollowTheVersions() throws Exception {
        JsonNode first = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 3, 3, null)));
        JsonNode second = add(MediaType.MOVIE, Function.identity());
        long id = first.path("id").asLong();

        JsonNode started = ok(patch(path(id, "")).header("If-Match", etag(first.path("version").asLong())),
            "{\"status\":\"IN_PROGRESS\",\"favorite\":true}", owner);
        assertThat(started.path("cycle").path("number").asInt()).as("the change to IN_PROGRESS starts cycle 1").isEqualTo(1);
        assertThat(started.path("favorite").asBoolean()).isTrue();

        MockHttpServletResponse stale = send(patch(path(id, "")).header("If-Match", etag(first.path("version").asLong())), "{\"pinned\":true}", owner);
        assertThat(stale.getStatus()).isEqualTo(409);
        assertThat(code(stale)).isEqualTo("VERSION_CONFLICT");
        assertThat(send(patch(path(id, "")), "{\"pinned\":true}", owner).getStatus()).isEqualTo(428);

        long cycle = started.path("cycle").path("id").asLong();
        long cycleVersion = started.path("cycle").path("version").asLong();
        JsonNode rated = ok(patch(path(id, "/cycles/" + cycle)).header("If-Match", etag(cycleVersion)),
            "{\"rating\":8,\"notes\":\"  Ótima trilha.  \",\"startedOn\":\"2026-03-01\"}", owner);
        assertThat(rated.path("cycle").path("rating").asInt()).isEqualTo(8);
        assertThat(rated.path("cycle").path("notes").asString()).isEqualTo("Ótima trilha.");
        assertThat(rated.path("cycle").path("startedOn").asString()).isEqualTo("2026-03-01");
        assertThat(send(patch(path(id, "/cycles/" + cycle)).header("If-Match", etag(cycleVersion)), "{\"rating\":9}", owner).getStatus())
            .as("a stale cycle version").isEqualTo(409);
        assertThat(send(patch(path(id, "/cycles/" + cycle)).header("If-Match", etag(rated.path("cycle").path("version").asLong())),
            "{\"rating\":11}", owner).getStatus()).isEqualTo(400);
        assertThat(records(id, "RATING")).isEqualTo(1);

        JsonNode pinned = ok(patch(path(second.path("id").asLong(), "")).header("If-Match", etag(second.path("version").asLong())),
            "{\"pinned\":true}", owner);
        assertThat(pinned.path("pinnedAt").isNull()).isFalse();
        JsonNode list = ok(get("/api/v1/entertainment/library"), null, owner);
        assertThat(list.path("totalElements").asInt()).isEqualTo(2);
        assertThat(list.path("content").get(0).path("id").asLong()).as("pinned first").isEqualTo(second.path("id").asLong());
        assertThat(ok(get("/api/v1/entertainment/library").param("status", "IN_PROGRESS"), null, owner).path("totalElements").asInt()).isEqualTo(1);
        assertThat(ok(get("/api/v1/entertainment/library").param("type", "MOVIE"), null, owner).path("content").get(0).path("id").asLong())
            .isEqualTo(second.path("id").asLong());
    }

    /** Task #229: Minha lista filters and orders in Postgres over the owner's library, pinned entries always first. */
    @Test
    void myListFiltersAndOrdersInPostgresWithPinnedEntriesFirst() throws Exception {
        JsonNode alfa = add(MediaType.MOVIE, i -> titled(i, "Alfa 100%_"));
        JsonNode watched = ok(post(path(alfa.path("id").asLong(), "/watch")), "{}", owner);
        ok(patch(path(alfa.path("id").asLong(), "/cycles/" + watched.path("cycle").path("id").asLong()))
            .header("If-Match", etag(watched.path("cycle").path("version").asLong())), "{\"rating\":9}", owner);
        JsonNode beta = add(MediaType.SERIES, i -> titled(seasons(i, new SeasonInfo(1, 4, 4, null)), "Beta"));
        JsonNode marked = ok(post(path(beta.path("id").asLong(), "/episodes")), episodes(1, 1, 2), owner);
        JsonNode betaFavorite = ok(patch(path(beta.path("id").asLong(), "")).header("If-Match", etag(marked.path("version").asLong())),
            "{\"favorite\":true}", owner);
        ok(patch(path(beta.path("id").asLong(), "/cycles/" + betaFavorite.path("cycle").path("id").asLong()))
            .header("If-Match", etag(betaFavorite.path("cycle").path("version").asLong())), "{\"rating\":6}", owner);
        JsonNode gama = add(MediaType.GAME, i -> titled(i, "Gama"));
        created(post(path(gama.path("id").asLong(), "/game-sessions")), "{\"minutes\":30}", UUID.randomUUID().toString(), owner);
        JsonNode delta = add(MediaType.BOOK, i -> titled(pages(i, 100), "Delta"));
        ok(patch(path(delta.path("id").asLong(), "")).header("If-Match", etag(delta.path("version").asLong())), "{\"pinned\":true}", owner);
        add(MediaType.MOVIE, i -> titled(i, "Alfa de outra conta"), other);

        assertThat(titles(Map.of())).containsExactly("Delta", "Gama", "Beta", "Alfa 100%_");
        assertThat(titles(Map.of("type", List.of("MOVIE", "SERIES")))).containsExactly("Beta", "Alfa 100%_");
        assertThat(titles(Map.of("status", List.of("COMPLETED", "PLANNED")))).containsExactly("Delta", "Alfa 100%_");
        assertThat(titles(Map.of("favorite", List.of("true")))).containsExactly("Beta");
        assertThat(titles(Map.of("pinned", List.of("true")))).containsExactly("Delta");
        assertThat(titles(Map.of("ratingMin", List.of("7")))).as("an unrated entry is out of a rating range").containsExactly("Alfa 100%_");
        assertThat(titles(Map.of("ratingMin", List.of("1"), "ratingMax", List.of("6")))).containsExactly("Beta");
        assertThat(titles(Map.of("finishedFrom", List.of("2026-03-01"), "finishedTo", List.of("2026-03-31")))).containsExactly("Alfa 100%_");
        assertThat(titles(Map.of("startedFrom", List.of("2026-03-20")))).as("a planned book has no cycle")
            .containsExactly("Gama", "Beta", "Alfa 100%_");
        assertThat(titles(Map.of("activeSince", List.of("2026-03-14")))).hasSize(4);
        assertThat(titles(Map.of("activeSince", List.of("2026-03-21")))).isEmpty();
        assertThat(titles(Map.of("q", List.of("100%_")))).as("wildcards are literal").containsExactly("Alfa 100%_");
        assertThat(titles(Map.of("q", List.of("  ALF ")))).containsExactly("Alfa 100%_");
        assertThat(titles(Map.of("sort", List.of("TITLE"), "direction", List.of("ASC")))).containsExactly("Delta", "Alfa 100%_", "Beta", "Gama");
        assertThat(titles(Map.of("sort", List.of("RATING")))).as("no rating goes last").containsExactly("Delta", "Alfa 100%_", "Beta", "Gama");
        assertThat(titles(Map.of("sort", List.of("PROGRESS"), "direction", List.of("ASC"))))
            .as("progress groups the types, so it only compares items of the same type")
            .containsExactly("Delta", "Gama", "Alfa 100%_", "Beta");

        assertThat(List.of(
            send(get("/api/v1/entertainment/library").param("ratingMin", "0"), null, owner),
            send(get("/api/v1/entertainment/library").param("ratingMin", "8").param("ratingMax", "7"), null, owner),
            send(get("/api/v1/entertainment/library").param("startedFrom", "2026-03-21").param("startedTo", "2026-03-20"), null, owner),
            send(get("/api/v1/entertainment/library").param("q", "x".repeat(201)), null, owner),
            send(get("/api/v1/entertainment/library").param("sort", "ID"), null, owner)))
            .extracting(MockHttpServletResponse::getStatus).containsOnly(400);
    }

    @Test
    void externalRatingOrdersEveryTypeOnTheSameZeroToTenScale() throws Exception {
        add(MediaType.BOOK, i -> rated(titled(i, "Livro"), "4.5"));
        add(MediaType.MOVIE, i -> rated(titled(i, "Filme"), "7.0"));
        add(MediaType.GAME, i -> titled(i, "Jogo sem nota"));

        assertThat(titles(Map.of("sort", List.of("EXTERNAL_RATING")))).as("a book's rating is not rescaled")
            .containsExactly("Filme", "Livro", "Jogo sem nota");
    }

    @Test
    void addingAnItemTwiceIsRefusedAndRemovingTheEntryRemovesItsCycleAndRecords() throws Exception {
        long item = resolve(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 3, 3, null)));
        JsonNode entry = created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", UUID.randomUUID().toString(), owner);
        MockHttpServletResponse twice = send(post("/api/v1/entertainment/library").header("Idempotency-Key", UUID.randomUUID().toString()),
            "{\"mediaItemId\":" + item + "}", owner);
        assertThat(code(twice)).isEqualTo("ALREADY_IN_LIBRARY");
        assertThat(send(post("/api/v1/entertainment/library").header("Idempotency-Key", UUID.randomUUID().toString()),
            "{\"mediaItemId\":999999999}", owner).getStatus()).isEqualTo(404);

        long id = entry.path("id").asLong();
        JsonNode marked = ok(post(path(id, "/episodes")), episodes(1, 1), owner);
        assertThat(mvc.perform(delete(path(id, "")).with(owner).header("If-Match", etag(marked.path("version").asLong())))
            .andReturn().getResponse().getStatus()).isEqualTo(204);
        assertThat(db.queryForObject("select count(*) from consumption_cycle where entry_id = ?", Integer.class, id)).isZero();
        assertThat(db.queryForObject("select count(*) from consumption_record where user_id = ?", Integer.class, ownerId)).isZero();
    }

    @Test
    void anotherAccountGets404OnEveryRouteAndTheOwnersDataStaysIntact() throws Exception {
        JsonNode entry = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 5, 5, null)));
        long id = entry.path("id").asLong();
        JsonNode marked = ok(post(path(id, "/episodes")), episodes(1, 1, 2), owner);
        long cycle = marked.path("cycle").path("id").asLong();
        long record = db.queryForObject("select min(id) from consumption_record where cycle_id = ? and type = 'EPISODE'", Long.class, cycle);
        String entryTag = etag(marked.path("version").asLong());
        String cycleTag = etag(marked.path("cycle").path("version").asLong());
        long game = add(MediaType.GAME, Function.identity()).path("id").asLong();
        long book = add(MediaType.BOOK, i -> pages(i, 100)).path("id").asLong();
        long movie = add(MediaType.MOVIE, Function.identity()).path("id").asLong();
        String key = UUID.randomUUID().toString();

        List<MockHttpServletResponse> attempts = List.of(
            send(get(path(id, "")), null, other),
            send(patch(path(id, "")).header("If-Match", entryTag), "{\"favorite\":true}", other),
            send(delete(path(id, "")).header("If-Match", entryTag), null, other),
            send(patch(path(id, "/cycles/" + cycle)).header("If-Match", cycleTag), "{\"rating\":1}", other),
            send(post(path(id, "/episodes")), episodes(1, 3), other),
            send(delete(path(id, "/episodes/1/1")), null, other),
            send(delete(path(id, "/records/" + record)), null, other),
            send(post(path(game, "/game-sessions")).header("Idempotency-Key", key), "{\"minutes\":10}", other),
            send(post(path(book, "/reading-sessions")).header("Idempotency-Key", key), "{\"startPage\":0,\"endPage\":10}", other),
            send(post(path(movie, "/watch")), "{}", other),
            send(get(path(id, "/episodes")), null, other),
            send(get(path(id, "/watch-providers")), null, other),
            send(get(path(movie, "/watch-providers")), null, other),
            send(get(path(id, "/related")), null, other),
            send(get(path(movie, "/related")), null, other));
        assertThat(attempts).extracting(MockHttpServletResponse::getStatus).containsOnly(404);

        long foreign = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 5, 5, null)), other).path("id").asLong();
        assertThat(send(delete(path(foreign, "/records/" + record)), null, other).getStatus()).as("a record of another entry").isEqualTo(404);
        assertThat(send(patch(path(foreign, "/cycles/" + cycle)).header("If-Match", cycleTag), "{\"rating\":1}", other).getStatus())
            .as("a cycle of another entry").isEqualTo(404);
        assertThat(ok(get("/api/v1/entertainment/library"), null, other).path("totalElements").asInt()).isEqualTo(1);

        JsonNode after = ok(get(path(id, "")), null, owner);
        assertThat(after.path("entry").path("version").asLong()).isEqualTo(marked.path("version").asLong());
        assertThat(after.path("entry").path("favorite").asBoolean()).isFalse();
        assertThat(after.path("entry").path("progress").path("watchedEpisodes").asInt()).isEqualTo(2);
        assertThat(after.path("entry").path("cycle").path("rating").isNull()).isTrue();
        assertThat(after.path("records")).hasSize(3);
        assertThat(db.queryForObject("select count(*) from consumption_record where user_id = ?", Integer.class, ownerId)).isEqualTo(3);
    }

    @Test
    void listAndDetailRunAConstantNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        trackedEntries(1);
        long one = queries(stats, get("/api/v1/entertainment/library"));
        long filteredOne = queries(stats, get("/api/v1/entertainment/library").param("ratingMax", "10").param("sort", "PROGRESS"));
        long detailOne = queries(stats, get(path(firstEntry(), "")));

        trackedEntries(4);
        long many = queries(stats, get("/api/v1/entertainment/library"));
        long filteredMany = queries(stats, get("/api/v1/entertainment/library").param("ratingMax", "10").param("sort", "PROGRESS"));
        long detailMany = queries(stats, get(path(firstEntry(), "")));

        assertThat(ok(get("/api/v1/entertainment/library"), null, owner).path("totalElements").asInt()).isEqualTo(25);
        assertThat(many).isEqualTo(one);
        assertThat(filteredMany).isEqualTo(filteredOne);
        assertThat(detailMany).isEqualTo(detailOne);
    }

    @Test
    void aSeriesStillInProductionWithEveryReleasedEpisodeWatchedDoesNotCompleteAndAwaitsRelease() throws Exception {
        long id = add(MediaType.SERIES, i -> inProduction(seasons(i, new SeasonInfo(1, 3, 3, null)))).path("id").asLong();

        JsonNode all = ok(post(path(id, "/episodes")), episodes(1, 1, 2, 3), owner);

        assertThat(all.path("progress").path("watchedEpisodes").asInt()).isEqualTo(3);
        assertThat(all.path("progress").path("totalEpisodes").asInt()).isEqualTo(3);
        assertThat(all.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(all.path("awaitingRelease").asBoolean()).isTrue();
    }

    @Test
    void openingAnEntryRefreshesASnapshotOlderThanSevenDaysAndKeepsTheOldOneWhenTheSourceFails() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 4, 4, null))).path("id").asLong();
        JsonNode opened = ok(get(path(id, "")), null, owner).path("media");
        String externalId = opened.path("ref").path("externalId").asString();
        long itemId = opened.path("id").asLong();
        Instant now = Instant.parse("2026-03-20T15:00:00Z");

        media.with(item("fake-media", externalId, MediaType.SERIES, "Título novo", i -> seasons(i, new SeasonInfo(1, 6, 6, null))));
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(6))), itemId);
        int calls = media.detailCalls.get();
        assertThat(ok(get(path(id, "")), null, owner).path("media").path("title").asString())
            .as("six days old: no source call").startsWith("Obra ");
        assertThat(media.detailCalls.get()).isEqualTo(calls);

        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(8))), itemId);
        JsonNode refreshed = ok(get(path(id, "")), null, owner);
        assertThat(refreshed.path("media").path("title").asString()).isEqualTo("Título novo");
        assertThat(refreshed.path("media").path("fetchedAt").asString()).isEqualTo("2026-03-20T15:00:00Z");
        assertThat(refreshed.path("entry").path("progress").path("totalEpisodes").asInt()).isEqualTo(6);

        media.with(item("fake-media", externalId, MediaType.SERIES, "Título que não chega"));
        media.failing(FakeCatalogProvider.down());
        try {
            db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(30))), itemId);
            JsonNode kept = ok(get(path(id, "")), null, owner);
            assertThat(kept.path("media").path("title").asString()).as("the old snapshot stays readable").isEqualTo("Título novo");
        } finally {
            media.failing(null);
        }
        int failedCalls = media.detailCalls.get();
        ok(get(path(id, "")), null, owner);
        assertThat(media.detailCalls.get()).as("a failed refresh is not retried on every open").isEqualTo(failedCalls);
    }

    @Test
    void anEpisodeAiredAfterTheSnapshotIsMarkableAndAPassedAirDateRefreshesTheDetail() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 18)))).path("id").asLong();
        JsonNode opened = ok(get(path(id, "")), null, owner).path("media");
        String externalId = opened.path("ref").path("externalId").asString();
        long itemId = opened.path("id").asLong();

        JsonNode nine = ok(post(path(id, "/episodes")), episodes(1, 1, 2, 3, 4, 5, 6, 7, 8, 9), owner);
        assertThat(nine.path("progress").path("watchedEpisodes").asInt()).as("episode 9 aired on 18/03").isEqualTo(9);
        assertThat(nine.path("progress").path("releasedEpisodes").asInt()).isEqualTo(9);
        assertThat(nine.path("awaitingRelease").asBoolean()).isTrue();

        media.with(item("fake-media", externalId, MediaType.SERIES, "Renovada", i -> seasons(i, new SeasonInfo(1, 12, 9, LocalDate.of(2026, 3, 25)))));
        int calls = media.detailCalls.get();
        ok(get(path(id, "")), null, owner);
        assertThat(media.detailCalls.get()).as("fetched less than 6 hours ago").isEqualTo(calls);

        Instant now = Instant.parse("2026-03-20T15:00:00Z");
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(1))), itemId);
        JsonNode refreshed = ok(get(path(id, "")), null, owner);
        assertThat(refreshed.path("media").path("title").asString()).as("one day old, with a passed air date").isEqualTo("Renovada");
        assertThat(refreshed.path("media").path("seasons").get(0).path("nextEpisodeDate").asString()).isEqualTo("2026-03-25");
        assertThat(refreshed.path("entry").path("progress").path("releasedEpisodes").asInt()).isEqualTo(9);
    }

    /** Task #240: a saved game gets its stores and time to beat in a normal refresh; a source that cannot tell the time keeps it. */
    @Test
    void aGamesStoresAndTimeToBeatArriveInARefreshAndAnUnknownTimeKeepsTheSavedOne() throws Exception {
        Instant now = Instant.parse("2026-03-20T15:00:00Z");
        String steam = "https://store.steampowered.com/app/1145350";
        long id = add(MediaType.GAME, Function.identity()).path("id").asLong();
        JsonNode saved = ok(get(path(id, "")), null, owner).path("media");
        long itemId = saved.path("id").asLong();
        String externalId = saved.path("ref").path("externalId").asString();
        assertThat(saved.path("stores")).isEmpty();
        assertThat(saved.path("timeToBeat").path("mainStoryMinutes").isNull()).isTrue();

        JsonNode filled = reopened(MediaType.GAME, id, itemId, externalId, now, i -> i.withGameDetails(List.of(
            new StoreLink(GameStore.GOG, "http://www.gog.com/game/x"), new StoreLink(GameStore.STEAM, steam)), new TimeToBeat(1800, 5700)));
        assertThat(filled.path("stores")).as("plain HTTP is no store").hasSize(1);
        assertThat(filled.path("stores").get(0).path("store").asString()).isEqualTo("STEAM");
        assertThat(filled.path("stores").get(0).path("url").asString()).isEqualTo(steam);
        assertThat(filled.path("timeToBeat").path("mainStoryMinutes").asInt()).isEqualTo(1800);
        assertThat(filled.path("timeToBeat").path("completionMinutes").asInt()).isEqualTo(5700);
        assertThat(filled.path("runtimeMinutes").isNull()).as("never a duration").isTrue();
        assertThat(ok(get(path(id, "")), null, owner).path("entry").path("progress").path("percent").isNull()).isTrue();

        JsonNode unknown = reopened(MediaType.GAME, id, itemId, externalId, now, i -> i.withGameDetails(List.of(new StoreLink(GameStore.STEAM, steam)), null));
        assertThat(unknown.path("timeToBeat").path("mainStoryMinutes").asInt()).as("the extra call failed").isEqualTo(1800);
        assertThat(unknown.path("timeToBeat").path("completionMinutes").asInt()).isEqualTo(5700);
        int calls = media.detailCalls.get();
        String resolve = "{\"type\":\"GAME\",\"provider\":\"fake-media\",\"externalId\":\"" + externalId + "\"}";
        ok(post("/api/v1/entertainment/items/resolve"), resolve, owner);
        assertThat(media.detailCalls.get()).as("incomplete details are not cached for 24 h").isEqualTo(calls + 1);

        JsonNode none = reopened(MediaType.GAME, id, itemId, externalId, now, i -> i.withGameDetails(List.of(), new TimeToBeat(null, 5700)));
        assertThat(none.path("stores")).as("the source no longer lists any").isEmpty();
        assertThat(none.path("timeToBeat").path("mainStoryMinutes").isNull()).isTrue();
        assertThat(none.path("timeToBeat").path("completionMinutes").asInt()).isEqualTo(5700);
        assertThat(send(get(path(id, "")), null, other).getStatus()).isEqualTo(404);
    }

    /** Task #241: a saved book gets where to buy and read it in a normal refresh, and loses the buy link when Google stops selling it. */
    @Test
    void aBooksOfferArrivesInARefreshAndLeavesWithTheSale() throws Exception {
        Instant now = Instant.parse("2026-03-20T15:00:00Z");
        String store = "https://play.google.com/store/books/details?id=x";
        String reader = "https://play.google.com/books/reader?id=x";
        long id = add(MediaType.BOOK, Function.identity()).path("id").asLong();
        JsonNode saved = ok(get(path(id, "")), null, owner).path("media");
        long itemId = saved.path("id").asLong();
        String externalId = saved.path("ref").path("externalId").asString();
        assertThat(saved.path("bookOffer").path("saleability").isNull()).as("a snapshot from before V27 says nothing").isTrue();
        assertThat(saved.path("bookOffer").path("formats")).isEmpty();

        JsonNode offered = reopened(MediaType.BOOK, id, itemId, externalId, now, i -> i.withBookOffer(new BookOffer(
            BookOffer.Saleability.FOR_SALE, store, BookOffer.Viewability.PARTIAL, reader, List.of(BookOffer.EbookFormat.EPUB)))).path("bookOffer");
        assertThat(offered.path("saleability").asString()).isEqualTo("FOR_SALE");
        assertThat(offered.path("buyUrl").asString()).isEqualTo(store);
        assertThat(offered.path("viewability").asString()).isEqualTo("PARTIAL");
        assertThat(offered.path("readerUrl").asString()).isEqualTo(reader);
        assertThat(offered.path("formats").get(0).asString()).isEqualTo("EPUB");

        JsonNode withdrawn = reopened(MediaType.BOOK, id, itemId, externalId, now, i -> i.withBookOffer(new BookOffer(
            BookOffer.Saleability.NOT_FOR_SALE, store, null, reader, List.of()))).path("bookOffer");
        assertThat(withdrawn.path("saleability").asString()).isEqualTo("NOT_FOR_SALE");
        assertThat(withdrawn.path("buyUrl").isNull()).isTrue();
        assertThat(withdrawn.path("readerUrl").isNull()).isTrue();
        assertThat(withdrawn.path("formats")).isEmpty();
    }

    /** The media of the entry opened with a snapshot 8 days old, after the source changed. */
    private JsonNode reopened(MediaType type, long id, long itemId, String externalId, Instant now, Function<CatalogItem, CatalogItem> change) throws Exception {
        media.with(item("fake-media", externalId, type, "Obra", change));
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(8))), itemId);
        return ok(get(path(id, "")), null, owner).path("media");
    }

    /** Task #228: a book's authors and source page live in the snapshot, sanitized, and every refresh rewrites them. */
    @Test
    void aBooksAuthorsAndSourcePageArePersistedAndRewrittenByEachRefresh() throws Exception {
        Instant now = Instant.parse("2026-03-20T15:00:00Z");
        long id = add(MediaType.BOOK, i -> authored(i, "https://books.google.com/books?id=zV4mEAAAQBAJ",
            " Itamar Vieira Junior ", "", "Itamar Vieira Junior", "x".repeat(300))).path("id").asLong();
        JsonNode opened = ok(get(path(id, "")), null, owner).path("media");
        long itemId = opened.path("id").asLong();
        String externalId = opened.path("ref").path("externalId").asString();

        assertThat(opened.path("authors")).extracting(JsonNode::asString)
            .containsExactly("Itamar Vieira Junior", "x".repeat(200));
        assertThat(opened.path("sourceUrl").asString()).isEqualTo("https://books.google.com/books?id=zV4mEAAAQBAJ");
        assertThat(db.queryForObject("select authors::text from media_item where id = ?", String.class, itemId))
            .startsWith("[\"Itamar Vieira Junior\", \"xxx");
        assertThat(db.queryForObject("select source_url from media_item where id = ?", String.class, itemId))
            .isEqualTo("https://books.google.com/books?id=zV4mEAAAQBAJ");

        media.with(item("fake-media", externalId, MediaType.BOOK, "Torto arado", i -> authored(i,
            "http://books.google.com/books?id=zV4mEAAAQBAJ", "Itamar Vieira Junior", "Outra Pessoa")));
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(8))), itemId);
        JsonNode stale = ok(get(path(id, "")), null, owner).path("media");
        assertThat(stale.path("authors")).as("opened after 7 days").extracting(JsonNode::asString)
            .containsExactly("Itamar Vieira Junior", "Outra Pessoa");
        assertThat(stale.path("sourceUrl").isNull()).as("plain HTTP is no link").isTrue();
        assertThat(db.queryForObject("select source_url from media_item where id = ?", String.class, itemId)).isNull();

        media.with(item("fake-media", externalId, MediaType.BOOK, "Torto arado", i -> authored(i,
            "https://books.google.com/books?id=zV4mEAAAQBAJ")));
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(200))), itemId);
        assertThat(renewal.renew("fake-media", now.minus(Duration.ofDays(150)), 2_000).renewed()).isEqualTo(1);
        assertThat(db.queryForObject("select authors::text from media_item where id = ?", String.class, itemId)).isEqualTo("[]");
        assertThat(db.queryForObject("select source_url from media_item where id = ?", String.class, itemId))
            .isEqualTo("https://books.google.com/books?id=zV4mEAAAQBAJ");
    }

    @Test
    void renewalRewritesOnlySnapshotsOlderThanTheCutoffAndKeepsThemWhenTheSourceFails() throws Exception {
        Instant now = Instant.parse("2026-03-20T15:00:00Z");
        JsonNode old = ok(get(path(add(MediaType.MOVIE, Function.identity()).path("id").asLong(), "")), null, owner).path("media");
        JsonNode recent = ok(get(path(add(MediaType.MOVIE, Function.identity()).path("id").asLong(), "")), null, owner).path("media");
        for (JsonNode m : List.of(old, recent))
            media.with(item("fake-media", m.path("ref").path("externalId").asString(), MediaType.MOVIE, "Renovado"));
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(151))), old.path("id").asLong());
        db.update("update media_item set fetched_at = ? where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(149))), recent.path("id").asLong());

        CatalogRenewal.Outcome outcome = renewal.renew("fake-media", now.minus(Duration.ofDays(150)), 2_000);

        assertThat(outcome).isEqualTo(new CatalogRenewal.Outcome(1, 0, 0));
        assertThat(title(old)).isEqualTo("Renovado");
        assertThat(db.queryForObject("select fetched_at from media_item where id = ?", Instant.class, old.path("id").asLong())).isEqualTo(now);
        assertThat(title(recent)).as("149 days old stays as it is").startsWith("Obra ");

        db.update("update media_item set fetched_at = ?, title = 'Antigo' where id = ?", java.sql.Timestamp.from(now.minus(Duration.ofDays(200))), old.path("id").asLong());
        media.failing(FakeCatalogProvider.down());
        try {
            assertThat(renewal.renew("fake-media", now.minus(Duration.ofDays(150)), 2_000)).isEqualTo(new CatalogRenewal.Outcome(0, 0, 1));
            assertThat(title(old)).isEqualTo("Antigo");
        } finally {
            media.failing(null);
        }
    }

    private String title(JsonNode media) {
        return db.queryForObject("select title from media_item where id = ?", String.class, media.path("id").asLong());
    }

    /** One series, game, book, movie and planned anime per round, each with progress except the anime. */
    private void trackedEntries(int rounds) throws Exception {
        for (int r = 0; r < rounds; r++) {
            ok(post(path(add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 4, 4, null))).path("id").asLong(), "/episodes")), episodes(1, 1, 2), owner);
            created(post(path(add(MediaType.GAME, Function.identity()).path("id").asLong(), "/game-sessions")), "{\"minutes\":30}", UUID.randomUUID().toString(), owner);
            created(post(path(add(MediaType.BOOK, i -> authored(pages(i, 200), "https://books.google.com/books?id=" + UUID.randomUUID(),
                "Autora " + UUID.randomUUID(), "Autor")).path("id").asLong(), "/reading-sessions")), "{\"startPage\":0,\"endPage\":20}", UUID.randomUUID().toString(), owner);
            ok(post(path(add(MediaType.MOVIE, Function.identity()).path("id").asLong(), "/watch")), "{}", owner);
            add(MediaType.ANIME, i -> seasons(i, new SeasonInfo(1, 12, 12, null)));
        }
    }

    @Test
    void theEpisodeGuideListsEverySeasonWithTheSourceTitlesAndTheTrackingsReleasedRule() throws Exception {
        String externalId = "series:" + UUID.randomUUID();
        media.withEpisodes(externalId, 1, List.of(
            new EpisodeInfo(1, 1, "<b>Começo</b>", LocalDate.of(2026, 1, 30), 24),
            new EpisodeInfo(1, 8, "Oito", LocalDate.of(2026, 3, 20), 25),
            new EpisodeInfo(1, 9, "Nove", LocalDate.of(2026, 3, 27), null)));
        media.with(item("fake-media", externalId, MediaType.SERIES, "Em exibição",
            i -> seasons(i, new SeasonInfo(0, 1, 1, null), new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 27)))));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"SERIES\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", owner).path("id").asLong();
        long id = created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", UUID.randomUUID().toString(), owner)
            .path("id").asLong();
        int calls = media.episodeCalls.get();

        JsonNode guide = ok(get(path(id, "/episodes")), null, owner);

        JsonNode seasons = guide.path("seasons");
        assertThat(seasons).extracting(s -> s.path("number").asInt()).containsExactly(0, 1);
        assertThat(seasons.get(0).path("episodes")).hasSize(1);
        assertThat(seasons.get(0).path("episodes").get(0).path("title").isNull()).as("a number the source does not list").isTrue();
        JsonNode regular = seasons.get(1).path("episodes");
        assertThat(regular).hasSize(12);
        assertThat(regular.get(0).path("title").asString()).as("plain text").isEqualTo("Começo");
        assertThat(regular.get(0).path("runtimeMinutes").asInt()).isEqualTo(24);
        assertThat(regular.get(7).path("released").asBoolean()).isTrue();
        assertThat(regular.get(8).path("released").asBoolean()).as("airs on 27/03").isFalse();
        assertThat(regular.get(8).path("airDate").asString()).isEqualTo("2026-03-27");
        assertThat(regular.get(11).path("title").isNull()).isTrue();
        assertThat(media.episodeCalls.get() - calls).isEqualTo(2);

        ok(get(path(id, "/episodes")), null, owner);
        assertThat(media.episodeCalls.get() - calls).as("seasons are cached").isEqualTo(2);
        assertThat(code(send(get(path(add(MediaType.GAME, Function.identity()).path("id").asLong(), "/episodes")), null, owner)))
            .isEqualTo("WRONG_MEDIA_TYPE");
    }

    @Test
    void theEpisodeGuideAnswers503WhileTheSourceIsDownAndTheEntryStaysReadable() throws Exception {
        long id = add(MediaType.ANIME, i -> seasons(i, new SeasonInfo(1, 3, 3, null))).path("id").asLong();
        media.failing(FakeCatalogProvider.down());
        try {
            MockHttpServletResponse down = send(get(path(id, "/episodes")), null, owner);
            assertThat(down.getStatus()).isEqualTo(503);
            assertThat(code(down)).isEqualTo("TEMPORARILY_UNAVAILABLE");
            assertThat(ok(get(path(id, "")), null, owner).path("media").path("seasons")).hasSize(1);
        } finally {
            media.failing(null);
        }
        assertThat(ok(get(path(id, "/episodes")), null, owner).path("seasons").get(0).path("episodes")).as("a failure is not cached").hasSize(3);
    }

    @Test
    void whereToWatchListsTheOffersOfTheSourceAndCachesThemAlsoWhenThereAreNone() throws Exception {
        long movie = add(MediaType.MOVIE, Function.identity()).path("id").asLong();
        media.withWatchOptions(externalId(movie), new WatchOptions("https://www.themoviedb.org/movie/550-fight-club/watch?locale=BR",
            List.of(new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("<b>Netflix</b>", "Globoplay")),
                new WatchOffer(WatchOffer.Kind.RENT, List.of("Apple TV")))));
        long nowhere = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 3, 3, null))).path("id").asLong();
        int calls = media.watchCalls.get();

        JsonNode found = ok(get(path(movie, "/watch-providers")), null, owner);

        assertThat(found.path("url").asString()).isEqualTo("https://www.themoviedb.org/movie/550-fight-club/watch?locale=BR");
        assertThat(found.path("offers")).extracting(o -> o.path("kind").asString()).containsExactly("SUBSCRIPTION", "RENT");
        assertThat(found.path("offers").get(0).path("providers")).extracting(JsonNode::asString).as("plain text").containsExactly("Netflix", "Globoplay");
        assertThat(ok(get(path(nowhere, "/watch-providers")), null, owner).path("offers")).isEmpty();
        assertThat(media.watchCalls.get() - calls).isEqualTo(2);

        ok(get(path(movie, "/watch-providers")), null, owner);
        ok(get(path(nowhere, "/watch-providers")), null, owner);
        assertThat(media.watchCalls.get() - calls).as("both answers are cached").isEqualTo(2);
        for (MediaType other : List.of(MediaType.GAME, MediaType.BOOK))
            assertThat(code(send(get(path(add(other, Function.identity()).path("id").asLong(), "/watch-providers")), null, owner)))
                .isEqualTo("WRONG_MEDIA_TYPE");
    }

    @Test
    void whereToWatchAnswers503WhileTheSourceIsDownAndTheEntryStaysReadable() throws Exception {
        long id = add(MediaType.MOVIE, Function.identity()).path("id").asLong();
        media.failing(FakeCatalogProvider.down());
        try {
            MockHttpServletResponse down = send(get(path(id, "/watch-providers")), null, owner);
            assertThat(down.getStatus()).isEqualTo(503);
            assertThat(code(down)).isEqualTo("TEMPORARILY_UNAVAILABLE");
            assertThat(ok(get(path(id, "")), null, owner).path("entry").path("id").asLong()).isEqualTo(id);
        } finally {
            media.failing(null);
        }
        assertThat(ok(get(path(id, "/watch-providers")), null, owner).path("offers")).as("a failure is not cached").isEmpty();
    }

    @Test
    void relatedWorksCarryOnlyTheCallersOwnEntriesOverASharedCacheInConstantQueries() throws Exception {
        long mine = add(MediaType.MOVIE, Function.identity()).path("id").asLong();
        String current = externalId(mine);
        long shared = db.queryForObject("select media_item_id from library_entry where id = ?", Long.class, mine);
        long theirs = created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + shared + "}", UUID.randomUUID().toString(), other).path("id").asLong();
        String myPart = externalId(add(MediaType.MOVIE, Function.identity()).path("id").asLong());
        String theirPart = externalId(add(MediaType.MOVIE, Function.identity(), other).path("id").asLong());
        media.withRelated(current, new RelatedContent(Stream.of(myPart, current, theirPart)
            .map(id -> new RelatedWork(RelatedWork.Relation.FRANCHISE, item("fake-media", id, MediaType.MOVIE, "<b>Parte</b> " + id))).toList(),
            List.of(Trailer.onYouTube("Trailer <i>oficial</i>", "Way9Dexny3w"), new Trailer("Outro host", "https://evil.example/watch?v=Way9Dexny3w"))));
        int calls = media.relatedCalls.get();

        JsonNode found = ok(get(path(mine, "/related")), null, owner);
        JsonNode foundByOther = ok(get(path(theirs, "/related")), null, other);

        assertThat(media.relatedCalls.get() - calls).as("one cache for both accounts").isEqualTo(1);
        assertThat(found.path("works")).extracting(w -> w.path("current").asBoolean()).containsExactly(false, true, false);
        assertThat(found.path("works").get(0).path("relation").asString()).isEqualTo("FRANCHISE");
        assertThat(found.path("works").get(0).path("item").path("title").asString()).isEqualTo("Parte " + myPart);
        assertThat(found.path("trailers")).singleElement().satisfies(t -> {
            assertThat(t.path("title").asString()).isEqualTo("Trailer oficial");
            assertThat(t.path("url").asString()).isEqualTo("https://www.youtube.com/watch?v=Way9Dexny3w");
        });
        assertThat(found.path("works")).extracting(w -> w.path("item").path("entry").isNull()).containsExactly(false, false, true);
        assertThat(found.path("works").get(1).path("item").path("entry").path("id").asLong()).isEqualTo(mine);
        assertThat(foundByOther.path("works")).extracting(w -> w.path("item").path("entry").isNull()).containsExactly(true, false, false);
        assertThat(foundByOther.path("works").get(1).path("item").path("entry").path("id").asLong()).isEqualTo(theirs);

        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long three = queries(stats, get(path(mine, "/related")));
        List<RelatedWork> many = new ArrayList<>();
        long crowded = add(MediaType.MOVIE, Function.identity()).path("id").asLong();
        for (int i = 0; i < 10; i++) many.add(new RelatedWork(RelatedWork.Relation.FRANCHISE,
            item("fake-media", externalId(add(MediaType.MOVIE, Function.identity()).path("id").asLong()), MediaType.MOVIE, "Parte " + i)));
        media.withRelated(externalId(crowded), new RelatedContent(many, List.of()));
        assertThat(queries(stats, get(path(crowded, "/related")))).isEqualTo(three);
    }

    @Test
    void relatedWorksAreEmptyWithoutAnyRefusedForGamesAndBooksAnd503WhileTheSourceIsDown() throws Exception {
        long id = add(MediaType.SERIES, i -> seasons(i, new SeasonInfo(1, 3, 3, null))).path("id").asLong();
        for (MediaType type : List.of(MediaType.GAME, MediaType.BOOK))
            assertThat(code(send(get(path(add(type, Function.identity()).path("id").asLong(), "/related")), null, owner))).isEqualTo("WRONG_MEDIA_TYPE");
        media.failing(FakeCatalogProvider.down());
        try {
            MockHttpServletResponse down = send(get(path(id, "/related")), null, owner);
            assertThat(down.getStatus()).isEqualTo(503);
            assertThat(code(down)).isEqualTo("TEMPORARILY_UNAVAILABLE");
            assertThat(ok(get(path(id, "")), null, owner).path("entry").path("id").asLong()).isEqualTo(id);
        } finally {
            media.failing(null);
        }
        JsonNode empty = ok(get(path(id, "/related")), null, owner);
        assertThat(empty.path("works").isArray()).isTrue();
        assertThat(empty.path("works")).isEmpty();
        assertThat(empty.path("trailers")).isEmpty();
    }

    @Test
    void searchShowsOnlyTheCallersOwnEntriesWithTheExternalRatingInConstantQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        JsonNode mine = add(MediaType.MOVIE, i -> rated(i, "8.7"));
        String mineRef = db.queryForObject("select external_id from media_external_ref where media_item_id = ?", String.class,
            mine.path("item").path("id").asLong());
        long theirs = resolve(MediaType.MOVIE, i -> i);
        created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + theirs + "}", UUID.randomUUID().toString(), other);
        String theirsRef = db.queryForObject("select external_id from media_external_ref where media_item_id = ?", String.class, theirs);

        JsonNode found = searchItems(owner);
        JsonNode mineFound = byExternalId(found, mineRef);
        assertThat(mineFound.path("externalRating").decimalValue()).isEqualByComparingTo("8.7");
        assertThat(mineFound.path("entry").path("id").asLong()).isEqualTo(mine.path("id").asLong());
        assertThat(mineFound.path("entry").path("status").asString()).isEqualTo("PLANNED");
        assertThat(byExternalId(found, theirsRef).path("entry").isNull()).as("another account's entry never shows").isTrue();
        assertThat(byExternalId(searchItems(other), mineRef).path("entry").isNull()).isTrue();

        long one = queries(stats, get("/api/v1/entertainment/search").param("q", "obra").param("types", "MOVIE"));
        for (int i = 0; i < 4; i++) add(MediaType.MOVIE, c -> c);
        long many = queries(stats, get("/api/v1/entertainment/search").param("q", "obra").param("types", "MOVIE"));
        assertThat(many).isEqualTo(one);
    }

    private String externalId(long entry) {
        return db.queryForObject("select r.external_id from media_external_ref r join library_entry e on e.media_item_id = r.media_item_id "
            + "where e.id = ?", String.class, entry);
    }

    private JsonNode searchItems(RequestPostProcessor as) throws Exception {
        JsonNode result = ok(get("/api/v1/entertainment/search").param("q", "obra").param("types", "MOVIE"), null, as);
        assertThat(result.path("groups").get(0).path("status").asString()).isEqualTo("OK");
        return result.path("groups").get(0).path("items");
    }

    private static JsonNode byExternalId(JsonNode items, String externalId) {
        for (JsonNode item : items) if (item.path("ref").path("externalId").asString().equals(externalId)) return item;
        throw new AssertionError("not found: " + externalId);
    }

    private long firstEntry() {
        return db.queryForObject("select min(id) from library_entry where user_id = ?", Long.class, ownerId);
    }

    private long queries(Statistics stats, MockHttpServletRequestBuilder request) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(request, null, owner);
        return stats.getPrepareStatementCount();
    }

    private JsonNode add(MediaType type, Function<CatalogItem, CatalogItem> change) throws Exception {
        return add(type, change, owner);
    }

    private JsonNode add(MediaType type, Function<CatalogItem, CatalogItem> change, RequestPostProcessor as) throws Exception {
        long item = resolve(type, change);
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", UUID.randomUUID().toString(), as);
    }

    private long resolve(MediaType type, Function<CatalogItem, CatalogItem> change) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, change));
        return ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", owner).path("id").asLong();
    }

    private List<String> titles(Map<String, List<String>> params) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/v1/entertainment/library");
        params.forEach((name, values) -> request.param(name, values.toArray(String[]::new)));
        List<String> titles = new ArrayList<>();
        ok(request, null, owner).path("content").forEach(e -> titles.add(e.path("item").path("title").asString()));
        return titles;
    }

    private static CatalogItem titled(CatalogItem i, String title) {
        return new CatalogItem(i.ref(), i.type(), title, i.originalTitle(), i.description(), i.releaseDate(), i.releaseYear(),
            i.images(), i.genres(), i.externalRating(), i.runtimeMinutes(), i.seasons(), i.platforms(), i.pageCount(), i.isbn(),
            i.edition(), i.inProduction(), i.sourceUrl(), i.authors());
    }

    private static CatalogItem seasons(CatalogItem i, SeasonInfo... seasons) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, 24,
            List.of(seasons), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem rated(CatalogItem i, String rating) {
        return new CatalogItem(i.ref(), i.type(), i.title(), i.originalTitle(), i.description(), i.releaseDate(), i.releaseYear(),
            i.images(), i.genres(), new BigDecimal(rating), i.runtimeMinutes(), i.seasons(), i.platforms(), i.pageCount(), i.isbn(),
            i.edition(), i.inProduction(), i.sourceUrl(), i.authors());
    }

    private static CatalogItem inProduction(CatalogItem i) {
        return new CatalogItem(i.ref(), i.type(), i.title(), i.originalTitle(), i.description(), i.releaseDate(), i.releaseYear(),
            i.images(), i.genres(), i.externalRating(), i.runtimeMinutes(), i.seasons(), i.platforms(), i.pageCount(), i.isbn(),
            i.edition(), true, i.sourceUrl(), i.authors());
    }

    private static CatalogItem authored(CatalogItem i, String sourceUrl, String... authors) {
        return new CatalogItem(i.ref(), i.type(), i.title(), i.originalTitle(), i.description(), i.releaseDate(), i.releaseYear(),
            i.images(), i.genres(), i.externalRating(), i.runtimeMinutes(), i.seasons(), i.platforms(), i.pageCount(), i.isbn(),
            i.edition(), i.inProduction(), sourceUrl, List.of(authors));
    }

    private static CatalogItem pages(CatalogItem i, int pages) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, null,
            List.of(), List.of(), pages, null, null, false, null, List.of());
    }

    private static String episodes(int season, int... numbers) {
        StringJoiner list = new StringJoiner(",", "{\"episodes\":[", "]}");
        for (int n : numbers) list.add("{\"season\":" + season + ",\"episode\":" + n + "}");
        return list.toString();
    }

    private static String path(long entry, String suffix) {
        return "/api/v1/entertainment/library/" + entry + suffix;
    }

    private static String etag(long version) {
        return "\"" + version + "\"";
    }

    private int records(long entry, String type) {
        return db.queryForObject("select count(*) from consumption_record r join consumption_cycle c on c.id = r.cycle_id"
            + " where c.entry_id = ? and r.type = ?", Integer.class, entry, type);
    }

    private JsonNode ok(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        MockHttpServletResponse response = send(request, body, as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return json.readTree(response.getContentAsString());
    }

    private JsonNode created(MockHttpServletRequestBuilder request, String body, String key, RequestPostProcessor as) throws Exception {
        MockHttpServletResponse response = send(request.header("Idempotency-Key", key), body, as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(201);
        return json.readTree(response.getContentAsString());
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        if (body != null) request.contentType("application/json").content(body);
        return mvc.perform(request.with(as)).andReturn().getResponse();
    }

    private String code(MockHttpServletResponse response) throws Exception {
        return json.readTree(response.getContentAsString()).path("code").asString();
    }

    private User user() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        return users.save(user);
    }
}
