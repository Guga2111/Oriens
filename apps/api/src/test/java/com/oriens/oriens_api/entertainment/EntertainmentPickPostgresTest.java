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
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.LongStream;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #233: Escolher o que consumir over the HTTP API, with the spec's example (movies and anime, up to 60 min,
 * Fantasia) for one account while another account keeps the same kind of entries.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-pick-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-pick-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentPickPostgresTest {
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
    void theSpecExampleKeepsFrierenSeasonTwoAndDropsTheLongMovieAndTheGame() throws Exception {
        Example mine = example(owner);
        example(other);
        int calls = media.detailCalls.get();

        JsonNode pool = ok(specExample(get("/api/v1/entertainment/pick/pool")), owner);
        assertThat(pool.path("eligible").asInt()).isEqualTo(1);
        assertThat(pool.path("preview")).extracting(i -> i.path("title").asString()).containsExactly("Frieren — 2ª temporada");
        assertThat(count(pool.path("types"), "type", "GAME")).as("the game alone, with the duration filter on").isZero();
        assertThat(count(pool.path("types"), "type", "MOVIE")).as("the 140 min movie is too long").isZero();
        assertThat(count(pool.path("genres"), "value", "Fantasia")).isEqualTo(1);
        assertThat(count(pool.path("statuses"), "status", "IN_PROGRESS")).isEqualTo(1);
        assertThat(pool.path("statuses")).as("the finished history is read only when asked for")
            .extracting(s -> s.path("status").asString()).containsExactly("PLANNED", "IN_PROGRESS");

        JsonNode pick = ok(specExample(get("/api/v1/entertainment/pick")), owner);
        assertThat(pick.path("entry").path("id").asLong()).isEqualTo(mine.frieren);
        assertThat(pick.path("minutes").asInt()).as("the next episode").isEqualTo(24);
        assertThat(pick.path("episode").path("season").asInt()).isEqualTo(1);
        assertThat(pick.path("episode").path("episode").asInt()).isEqualTo(5);
        assertThat(pick.path("eligible").asInt()).isEqualTo(1);
        assertThat(pick.path("repeated").asBoolean()).isFalse();
        assertThat(media.detailCalls.get()).as("the draw reads only the stored snapshot").isEqualTo(calls);

        JsonNode durationOff = ok(get("/api/v1/entertainment/pick/pool").param("genre", "Fantasia"), owner);
        assertThat(durationOff.path("eligible").asInt()).as("movie, Frieren and the game").isEqualTo(3);
    }

    @Test
    void theSameSuggestionDoesNotRepeatWhileThereAreOthers() throws Exception {
        Example mine = example(owner);
        long second = add(MediaType.ANIME, i -> episodic(i, 23, "Fantasia"), owner);
        long last = 0;
        for (int round = 0; round < 12; round++) {
            JsonNode pick = ok(specExample(get("/api/v1/entertainment/pick")).param("exclude", String.valueOf(last)), owner);
            long drawn = pick.path("entry").path("id").asLong();
            assertThat(drawn).isNotEqualTo(last).isIn(mine.frieren, second);
            assertThat(pick.path("repeated").asBoolean()).isFalse();
            last = drawn;
        }

        JsonNode repeated = ok(specExample(get("/api/v1/entertainment/pick"))
            .param("exclude", String.valueOf(mine.frieren), String.valueOf(second)), owner);
        assertThat(repeated.path("entry").path("id").asLong()).isIn(mine.frieren, second);
        assertThat(repeated.path("repeated").asBoolean()).isTrue();
    }

    @Test
    void anotherAccountsEntriesNeverEnterAndTheirIdsInExcludeChangeNothing() throws Exception {
        Example mine = example(owner);
        Example theirs = example(other);

        JsonNode pick = ok(specExample(get("/api/v1/entertainment/pick")).param("exclude", String.valueOf(theirs.frieren)), owner);
        assertThat(pick.path("entry").path("id").asLong()).isEqualTo(mine.frieren);
        assertThat(pick.path("repeated").asBoolean()).isFalse();

        JsonNode empty = ok(specExample(get("/api/v1/entertainment/pick")), SignedIn.as(user().getEmail(), "USER"));
        assertThat(empty.path("entry").isNull()).isTrue();
        assertThat(empty.path("eligible").asInt()).isZero();
        assertThat(ok(get("/api/v1/entertainment/pick/pool"), SignedIn.as(user().getEmail(), "USER")).path("genres")).isEmpty();
    }

    @Test
    void invalidFiltersAnswer400() throws Exception {
        example(owner);
        String[] tooMany = LongStream.rangeClosed(1, 21).mapToObj(String::valueOf).toArray(String[]::new);
        assertThat(send(get("/api/v1/entertainment/pick").param("exclude", tooMany), owner).getStatus()).isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/pick").param("maxMinutes", "0"), owner).getStatus()).isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/pick/pool").param("minRating", "11"), owner).getStatus()).isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/pick/pool").param("yearFrom", "2020").param("yearTo", "2010"), owner).getStatus())
            .isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/pick/pool").param("type", "PODCAST"), owner).getStatus()).isEqualTo(400);
        assertThat(send(get("/api/v1/entertainment/pick").param("exclude", ""), owner).getStatus()).as("an empty exclude is none").isEqualTo(200);
    }

    @Test
    void thePoolAndTheDrawReadInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        example(owner);
        long few = queries(stats, "/api/v1/entertainment/pick/pool");
        long fewDraw = queries(stats, "/api/v1/entertainment/pick");
        example(owner);
        for (int i = 0; i < 3; i++) add(MediaType.SERIES, s -> episodic(s, 40, "Drama"), owner);
        assertThat(queries(stats, "/api/v1/entertainment/pick/pool")).isEqualTo(few);
        assertThat(queries(stats, "/api/v1/entertainment/pick")).isEqualTo(fewDraw);
    }

    /** The spec's example: a 140 min fantasy movie, Frieren's second season in progress (4 of 10) and a fantasy game. */
    private record Example(long movie, long frieren, long game) {}

    private Example example(RequestPostProcessor as) throws Exception {
        long movie = add(MediaType.MOVIE, i -> movie(i, 140), as);
        long frieren = add(MediaType.ANIME, i -> frieren(i), as);
        ok(post(path(frieren, "/episodes")), "{\"watchedOn\":\"2026-12-10\",\"episodes\":[{\"season\":1,\"episode\":1},"
            + "{\"season\":1,\"episode\":2},{\"season\":1,\"episode\":3},{\"season\":1,\"episode\":4}]}", as);
        long game = add(MediaType.GAME, i -> game(i), as);
        return new Example(movie, frieren, game);
    }

    private static MockHttpServletRequestBuilder specExample(MockHttpServletRequestBuilder request) {
        return request.param("type", "MOVIE", "ANIME").param("maxMinutes", "60").param("genre", "Fantasia");
    }

    private long queries(Statistics stats, String route) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(get(route), owner);
        return stats.getPrepareStatementCount();
    }

    private static int count(JsonNode facets, String key, String value) {
        for (JsonNode facet : facets) if (facet.path(key).asString().equals(value)) return facet.path("count").asInt();
        throw new AssertionError("no facet " + value);
    }

    private long add(MediaType type, Function<CatalogItem, CatalogItem> change, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, change));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static CatalogItem movie(CatalogItem i, int minutes) {
        return new CatalogItem(i.ref(), i.type(), "Filme longo", null, null, null, 2024, i.images(), List.of("Fantasia", "Aventura"),
            null, minutes, List.of(), List.of(), null, null, null, false, null, List.of());
    }

    private static CatalogItem frieren(CatalogItem i) {
        return new CatalogItem(i.ref(), i.type(), "Frieren — 2ª temporada", null, null, null, 2026, i.images(),
            List.of("Animação", "Fantasia"), null, 24, List.of(new SeasonInfo(1, 10, 10, null)), List.of(), null, null, null,
            false, null, List.of());
    }

    private static CatalogItem game(CatalogItem i) {
        return new CatalogItem(i.ref(), i.type(), "Jogo de fantasia", null, null, null, 2025, i.images(), List.of("Fantasia"), null,
            null, List.of(), List.of("PC"), null, null, null, false, null, List.of());
    }

    private static CatalogItem episodic(CatalogItem i, int runtime, String genre) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2025, i.images(), List.of(genre), null, runtime,
            List.of(new SeasonInfo(1, 12, 12, null)), List.of(), null, null, null, false, null, List.of());
    }

    private static String path(long entry, String suffix) {
        return "/api/v1/entertainment/library/" + entry + suffix;
    }

    private JsonNode ok(MockHttpServletRequestBuilder request, RequestPostProcessor as) throws Exception {
        return ok(request, null, as);
    }

    private JsonNode ok(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        if (body != null) request.contentType("application/json").content(body);
        MockHttpServletResponse response = send(request, as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return json.readTree(response.getContentAsString());
    }

    private JsonNode created(MockHttpServletRequestBuilder request, String body, RequestPostProcessor as) throws Exception {
        MockHttpServletResponse response = send(request.header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content(body), as);
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(201);
        return json.readTree(response.getContentAsString());
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request, RequestPostProcessor as) throws Exception {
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
