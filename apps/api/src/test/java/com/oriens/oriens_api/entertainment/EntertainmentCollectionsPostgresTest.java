package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.MediaType;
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
import java.util.function.Function;
import java.util.stream.StreamSupport;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #237: collections over the HTTP API. A collection groups entries of any type in a manual order and never
 * changes them; every collection, item and entry of another account answers 404.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-collections-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-collections-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentCollectionsPostgresTest {
    private static final String COLLECTIONS = "/api/v1/entertainment/collections";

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
    void aCollectionMixesTypesInTheManualOrderWithTheFirstFourCoversAndTheTypesInside() throws Exception {
        long movie = add(MediaType.MOVIE, "Perfect Days", owner);
        long anime = add(MediaType.ANIME, "Frieren", owner);
        long book = add(MediaType.BOOK, "Quarto de despejo", owner);
        long game = add(MediaType.GAME, "Ghost of Yotei", owner);
        long series = add(MediaType.SERIES, "Shogun", owner);
        JsonNode japan = create("  Japão  ", "Animes, filmes e séries que se passam no Japão.", owner);
        assertThat(japan.path("name").asString()).isEqualTo("Japão");
        assertThat(japan.path("itemCount").asInt()).isZero();
        long secondMovie = add(MediaType.MOVIE, "Your Name.", owner);
        for (long entry : List.of(movie, anime, book, game, series, secondMovie)) addItem(japan, entry, owner);

        JsonNode card = only(ok(get(COLLECTIONS), null, owner).path("content"));
        assertThat(card.path("itemCount").asInt()).isEqualTo(6);
        // The chips follow the first time each type shows up in the manual order, as the prototype reads them.
        assertThat(strings(card.path("types"))).containsExactly("MOVIE", "ANIME", "BOOK", "GAME", "SERIES");
        assertThat(strings(card.path("covers"), "title")).containsExactly("Perfect Days", "Frieren", "Quarto de despejo", "Ghost of Yotei");

        JsonNode detail = ok(get(COLLECTIONS + "/" + id(japan)), null, owner);
        assertThat(longs(detail.path("items"), "id")).containsExactly(movie, anime, book, game, series, secondMovie);
        assertThat(detail.path("collection").path("description").asString()).startsWith("Animes");

        // A new order moves the chips: the anime first, then the series, and the movies from their first one on.
        long version = detail.path("collection").path("version").asLong();
        ok(put(COLLECTIONS + "/" + id(japan) + "/order").header("If-Match", match(version)),
            entryIds(anime, series, secondMovie, game, book, movie), owner);
        JsonNode reordered = only(ok(get(COLLECTIONS), null, owner).path("content"));
        assertThat(strings(reordered.path("types"))).containsExactly("ANIME", "SERIES", "MOVIE", "GAME", "BOOK");
        assertThat(strings(reordered.path("covers"), "title")).containsExactly("Frieren", "Shogun", "Your Name.", "Ghost of Yotei");
    }

    @Test
    void creatingWithTheSameKeyReplaysAndAddingTheSameEntryTwiceKeepsItOnce() throws Exception {
        String key = UUID.randomUUID().toString();
        String body = "{\"name\":\"Clássicos\"}";
        MockHttpServletResponse first = send(post(COLLECTIONS).header("Idempotency-Key", key), body, owner);
        MockHttpServletResponse again = send(post(COLLECTIONS).header("Idempotency-Key", key), body, owner);
        assertThat(first.getStatus()).isEqualTo(201);
        assertThat(again.getStatus()).isEqualTo(201);
        assertThat(json.readTree(again.getContentAsString()).path("id").asLong())
            .isEqualTo(json.readTree(first.getContentAsString()).path("id").asLong());
        assertThat(ok(get(COLLECTIONS), null, owner).path("content")).hasSize(1);
        assertThat(send(post(COLLECTIONS).header("Idempotency-Key", UUID.randomUUID().toString()), "{\"name\":\"  \"}", owner)
            .getStatus()).isEqualTo(400);

        JsonNode collection = json.readTree(first.getContentAsString());
        long movie = add(MediaType.MOVIE, "Duna", owner);
        long added = addItem(collection, movie, owner).path("version").asLong();
        JsonNode repeated = addItem(collection, movie, owner);
        assertThat(repeated.path("itemCount").asInt()).isEqualTo(1);
        assertThat(repeated.path("version").asLong()).as("nothing changed the second time").isEqualTo(added);
        assertThat(db.queryForObject("select count(*) from collection_item where entry_id = ?", Long.class, movie)).isEqualTo(1);
    }

    @Test
    void anEntryCanBeInSeveralCollectionsAndTheyAreEditedAndDeletedByVersion() throws Exception {
        long movie = add(MediaType.MOVIE, "Your Name", owner);
        JsonNode japan = create("Japão", null, owner);
        JsonNode family = create("Família", null, owner);
        addItem(japan, movie, owner);
        JsonNode inFamily = addItem(family, movie, owner);
        assertThat(ok(get(COLLECTIONS), null, owner).path("content")).allSatisfy(c -> assertThat(c.path("itemCount").asInt()).isEqualTo(1));

        assertThat(send(put(COLLECTIONS + "/" + id(family)).header("If-Match", match(inFamily.path("version").asLong() - 1)),
            "{\"name\":\"Casa\"}", owner).getStatus()).isEqualTo(409);
        JsonNode renamed = ok(put(COLLECTIONS + "/" + id(family)).header("If-Match", match(inFamily.path("version").asLong())),
            "{\"name\":\"Para ver com a família\",\"description\":\"De qualquer tipo.\"}", owner);
        assertThat(renamed.path("name").asString()).isEqualTo("Para ver com a família");
        assertThat(send(put(COLLECTIONS + "/" + id(family)), "{\"name\":\"Casa\"}", owner).getStatus()).as("If-Match required").isEqualTo(428);

        assertThat(send(delete(COLLECTIONS + "/" + id(family)).header("If-Match", match(inFamily.path("version").asLong())), null, owner)
            .getStatus()).isEqualTo(409);
        assertThat(send(delete(COLLECTIONS + "/" + id(family)).header("If-Match", match(renamed.path("version").asLong())), null, owner)
            .getStatus()).isEqualTo(204);
        assertThat(only(ok(get(COLLECTIONS), null, owner).path("content")).path("itemCount").asInt()).isEqualTo(1);
        assertThat(ok(get(library(movie)), null, owner).path("entry").path("id").asLong()).isEqualTo(movie);
    }

    @Test
    void reorderingWithAStaleVersionAnswers409AndKeepsTheOrder() throws Exception {
        long a = add(MediaType.MOVIE, "A", owner);
        long b = add(MediaType.GAME, "B", owner);
        long c = add(MediaType.BOOK, "C", owner);
        JsonNode collection = create("Ordem", null, owner);
        addItem(collection, a, owner);
        addItem(collection, b, owner);
        long version = addItem(collection, c, owner).path("version").asLong();
        String order = COLLECTIONS + "/" + id(collection) + "/order";

        JsonNode moved = ok(put(order).header("If-Match", match(version)), entryIds(c, a, b), owner);
        assertThat(longs(moved.path("items"), "id")).containsExactly(c, a, b);
        assertThat(moved.path("collection").path("version").asLong()).isGreaterThan(version);

        MockHttpServletResponse stale = send(put(order).header("If-Match", match(version)), entryIds(b, c, a), owner);
        assertThat(stale.getStatus()).isEqualTo(409);
        assertThat(json.readTree(stale.getContentAsString()).path("code").asString()).isEqualTo("VERSION_CONFLICT");
        long current = moved.path("collection").path("version").asLong();
        assertThat(send(put(order).header("If-Match", match(current)), entryIds(a, b), owner).getStatus()).as("every item, once").isEqualTo(400);
        assertThat(send(put(order).header("If-Match", match(current)), entryIds(a, a, b), owner).getStatus()).isEqualTo(400);
        assertThat(send(put(order), entryIds(a, b, c), owner).getStatus()).isEqualTo(428);
        assertThat(longs(ok(get(COLLECTIONS + "/" + id(collection)), null, owner).path("items"), "id")).containsExactly(c, a, b);
    }

    @Test
    void removingAnItemOrTheCollectionKeepsTheEntryStateCyclesAndRecords() throws Exception {
        long game = add(MediaType.GAME, "Hades II", owner);
        created(post(library(game) + "/game-sessions"), "{\"minutes\":90,\"platform\":\"PC\",\"playedOn\":\"2026-12-06\"}", owner);
        JsonNode before = ok(get(library(game)), null, owner);
        long cycles = count("consumption_cycle", game);
        long records = count("consumption_record", game);
        JsonNode collection = create("Roguelikes", null, owner);
        addItem(collection, game, owner);

        JsonNode emptied = ok(delete(COLLECTIONS + "/" + id(collection) + "/items/" + game), null, owner);
        assertThat(emptied.path("items")).isEmpty();
        assertThat(send(delete(COLLECTIONS + "/" + id(collection) + "/items/" + game), null, owner).getStatus()).isEqualTo(404);
        JsonNode again = addItem(collection, game, owner);
        assertThat(send(delete(COLLECTIONS + "/" + id(collection)).header("If-Match", match(again.path("version").asLong())), null, owner)
            .getStatus()).isEqualTo(204);

        JsonNode after = ok(get(library(game)), null, owner);
        assertThat(after.path("entry").path("status").asString()).isEqualTo(before.path("entry").path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(after.path("entry").path("version").asLong()).isEqualTo(before.path("entry").path("version").asLong());
        assertThat(after.path("entry").path("progress").path("minutesPlayed").asInt()).isEqualTo(90);
        assertThat(after.path("cycles")).isEqualTo(before.path("cycles"));
        assertThat(count("consumption_cycle", game)).isEqualTo(cycles);
        assertThat(count("consumption_record", game)).isEqualTo(records);
    }

    @Test
    void removingTheEntryFromTheLibraryTakesItOutOfItsCollections() throws Exception {
        long movie = add(MediaType.MOVIE, "Aftersun", owner);
        JsonNode collection = create("Dramas", null, owner);
        addItem(collection, movie, owner);
        long version = ok(get(library(movie)), null, owner).path("entry").path("version").asLong();
        assertThat(send(delete(library(movie)).header("If-Match", match(version)), null, owner).getStatus()).isEqualTo(204);
        assertThat(ok(get(COLLECTIONS + "/" + id(collection)), null, owner).path("items")).isEmpty();
    }

    @Test
    void collectionsItemsAndEntriesOfAnotherAccountAnswer404AndStayUntouched() throws Exception {
        long theirMovie = add(MediaType.MOVIE, "Deles", other);
        JsonNode theirs = create("Deles", null, other);
        JsonNode withItem = addItem(theirs, theirMovie, other);
        long mine = add(MediaType.MOVIE, "Meu", owner);
        JsonNode ours = create("Minha", null, owner);
        String path = COLLECTIONS + "/" + id(theirs);
        String version = match(withItem.path("version").asLong());

        assertThat(ok(get(COLLECTIONS), null, owner).path("content")).extracting(c -> c.path("id").asLong()).containsExactly(id(ours));
        List<MockHttpServletRequestBuilder> foreign = List.of(
            get(path),
            put(path).header("If-Match", version).contentType("application/json").content("{\"name\":\"Invadida\"}"),
            delete(path).header("If-Match", version),
            post(path + "/items").contentType("application/json").content("{\"entryId\":" + mine + "}"),
            delete(path + "/items/" + theirMovie),
            put(path + "/order").header("If-Match", version).contentType("application/json").content(entryIds(theirMovie)),
            get("/api/v1/entertainment/library").param("collection", String.valueOf(id(theirs))),
            get("/api/v1/entertainment/pick").param("collection", String.valueOf(id(theirs))),
            get("/api/v1/entertainment/pick/pool").param("collection", String.valueOf(id(theirs))),
            post(COLLECTIONS + "/" + id(ours) + "/items").contentType("application/json").content("{\"entryId\":" + theirMovie + "}"),
            delete(COLLECTIONS + "/" + id(ours) + "/items/" + theirMovie),
            get(COLLECTIONS + "/999999999"),
            post(COLLECTIONS + "/" + id(ours) + "/items").contentType("application/json").content("{\"entryId\":999999999}"));
        for (MockHttpServletRequestBuilder request : foreign)
            assertThat(mvc.perform(request.with(owner)).andReturn().getResponse().getStatus()).as(request.toString()).isEqualTo(404);

        JsonNode intact = ok(get(path), null, other);
        assertThat(intact.path("collection").path("name").asString()).isEqualTo("Deles");
        assertThat(intact.path("collection").path("version").asLong()).isEqualTo(withItem.path("version").asLong());
        assertThat(longs(intact.path("items"), "id")).containsExactly(theirMovie);
        assertThat(ok(get(COLLECTIONS + "/" + id(ours)), null, owner).path("items")).isEmpty();
    }

    @Test
    void minhaListaAndEscolherFilterByCollectionTogetherWithTheOtherFilters() throws Exception {
        long movie = add(MediaType.MOVIE, "Perfect Days", owner);
        long anime = add(MediaType.ANIME, "Frieren", owner);
        long outside = add(MediaType.MOVIE, "Fora", owner);
        JsonNode japan = create("Japão", null, owner);
        addItem(japan, movie, owner);
        addItem(japan, anime, owner);
        String collection = String.valueOf(id(japan));

        assertThat(longs(ok(get("/api/v1/entertainment/library").param("collection", collection), null, owner).path("content"), "id"))
            .containsExactlyInAnyOrder(movie, anime);
        assertThat(longs(ok(get("/api/v1/entertainment/library").param("collection", collection).param("type", "MOVIE"), null, owner)
            .path("content"), "id")).containsExactly(movie);
        assertThat(longs(ok(get("/api/v1/entertainment/library"), null, owner).path("content"), "id")).contains(outside);

        JsonNode pool = ok(get("/api/v1/entertainment/pick/pool").param("collection", collection), null, owner);
        assertThat(pool.path("eligible").asInt()).isEqualTo(2);
        assertThat(ok(get("/api/v1/entertainment/pick/pool").param("collection", collection).param("type", "ANIME"), null, owner)
            .path("eligible").asInt()).isEqualTo(1);
        JsonNode drawn = ok(get("/api/v1/entertainment/pick").param("collection", collection).param("type", "MOVIE"), null, owner);
        assertThat(drawn.path("entry").path("id").asLong()).isEqualTo(movie);
        assertThat(drawn.path("eligible").asInt()).isEqualTo(1);
    }

    @Test
    void theCollectionsTheirDetailAndTheFiltersReadInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        JsonNode first = filled(2);
        String detail = COLLECTIONS + "/" + id(first);
        String list = "/api/v1/entertainment/library?collection=" + id(first);
        String pool = "/api/v1/entertainment/pick/pool?collection=" + id(first);
        String pick = "/api/v1/entertainment/pick?collection=" + id(first);
        long fewCollections = queries(stats, COLLECTIONS);
        long fewDetail = queries(stats, detail);
        long fewList = queries(stats, list);
        long fewPool = queries(stats, pool);
        long fewPick = queries(stats, pick);

        for (int i = 0; i < 4; i++) filled(6);
        for (int i = 0; i < 6; i++) addItem(first, add(MediaType.values()[i % MediaType.values().length], "Mais " + i, owner), owner);
        assertThat(queries(stats, COLLECTIONS)).isEqualTo(fewCollections);
        assertThat(queries(stats, detail)).isEqualTo(fewDetail);
        assertThat(queries(stats, list)).isEqualTo(fewList);
        assertThat(queries(stats, pool)).isEqualTo(fewPool);
        assertThat(queries(stats, pick)).isEqualTo(fewPick);
    }

    private JsonNode filled(int items) throws Exception {
        JsonNode collection = create("Coleção " + UUID.randomUUID(), null, owner);
        for (int i = 0; i < items; i++) addItem(collection, add(MediaType.values()[i % MediaType.values().length], "Item " + i, owner), owner);
        return collection;
    }

    private long queries(Statistics stats, String route) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(get(route), null, owner);
        return stats.getPrepareStatementCount();
    }

    private long count(String table, long entry) {
        String cycleOf = "consumption_cycle".equals(table) ? "entry_id = ?" : "cycle_id in (select id from consumption_cycle where entry_id = ?)";
        return db.queryForObject("select count(*) from " + table + " where " + cycleOf, Long.class, entry);
    }

    private JsonNode create(String name, String description, RequestPostProcessor as) throws Exception {
        String body = "{\"name\":" + json.writeValueAsString(name)
            + (description == null ? "" : ",\"description\":" + json.writeValueAsString(description)) + "}";
        return created(post(COLLECTIONS), body, as);
    }

    private JsonNode addItem(JsonNode collection, long entry, RequestPostProcessor as) throws Exception {
        return ok(post(COLLECTIONS + "/" + id(collection) + "/items"), "{\"entryId\":" + entry + "}", as);
    }

    private long add(MediaType type, String title, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, title, Function.identity()));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static long id(JsonNode collection) {
        return collection.path("id").asLong();
    }

    private static JsonNode only(JsonNode array) {
        assertThat(array).hasSize(1);
        return array.get(0);
    }

    private static List<String> strings(JsonNode array) {
        return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
    }

    private static List<String> strings(JsonNode array, String field) {
        return StreamSupport.stream(array.spliterator(), false).map(n -> n.path(field).asString()).toList();
    }

    private static List<Long> longs(JsonNode array, String field) {
        return StreamSupport.stream(array.spliterator(), false).map(n -> n.path(field).asLong()).toList();
    }

    private static String entryIds(long... ids) {
        return "{\"entryIds\":" + Arrays.toString(ids) + "}";
    }

    private static String match(long version) {
        return "\"" + version + "\"";
    }

    private static String library(long entry) {
        return "/api/v1/entertainment/library/" + entry;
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
