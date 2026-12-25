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
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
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

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #241: quotes of a book's reading cycles over the HTTP API, with the product's today fixed on 20/12/2026. They
 * belong to one cycle and leave with it; every quote, cycle and entry of another account answers 404.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-quotes-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-quotes-project",
    "oriens.entertainment.providers.movie=fake-media",
    "oriens.entertainment.providers.series=fake-media",
    "oriens.entertainment.providers.anime=fake-media",
    "oriens.entertainment.providers.game=fake-media",
    "oriens.entertainment.providers.book=fake-media"
})
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class EntertainmentQuotesPostgresTest {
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
    void aQuoteKeepsItsTextPageAndDayAndIsListedLatestCycleFirst() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long first = read(book, 40);
        JsonNode plain = quote(book, first, "{\"text\":\"  Sem a terra,\\n<b>a gente</b> não é nada.  \",\"page\":38,\"quotedOn\":\"2026-12-02\"}");
        assertThat(plain.path("text").asString()).as("stripped, otherwise as typed").isEqualTo("Sem a terra,\n<b>a gente</b> não é nada.");
        assertThat(plain.path("page").asInt()).isEqualTo(38);
        assertThat(plain.path("cycleNumber").asInt()).isEqualTo(1);
        JsonNode today = quote(book, first, "{\"text\":\"Sem página\"}");
        assertThat(today.path("page").isNull()).isTrue();
        assertThat(today.path("quotedOn").asString()).as("without a day, today").isEqualTo("2026-12-20");

        long second = reread(book);
        quote(book, second, "{\"text\":\"Na releitura\",\"quotedOn\":\"2026-12-01\"}");
        JsonNode page = ok(get(quotes(book)), null, owner);
        assertThat(page.path("content")).extracting(q -> q.path("text").asString())
            .containsExactly("Na releitura", "Sem página", "Sem a terra,\n<b>a gente</b> não é nada.");
        assertThat(page.path("content")).extracting(q -> q.path("cycleNumber").asInt()).containsExactly(2, 1, 1);
        assertThat(ok(get(quotes(book)).param("size", "2").param("page", "1"), null, owner).path("content")).hasSize(1);
        assertThat(send(get(quotes(book)).param("size", "101"), null, owner).getStatus()).isEqualTo(400);

        JsonNode detail = ok(get(library(book)), null, owner);
        assertThat(detail.path("entry").path("cycle").path("quotes").asInt()).isEqualTo(1);
        assertThat(detail.path("cycles")).extracting(c -> c.path("quotes").asInt()).containsExactly(2, 1);
    }

    @Test
    void anInvalidQuoteIsRefusedAndNothingIsSaved() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        for (String body : List.of("{}", "{\"text\":\" \\n \"}", "{\"text\":\"a\\u0000b\"}", "{\"text\":\"" + "a".repeat(2001) + "\"}", "{\"text\":\"a\",\"page\":0}",
                "{\"text\":\"a\",\"page\":100001}", "{\"text\":\"a\",\"page\":1.5}",
                "{\"text\":\"a\",\"quotedOn\":\"20/12/2026\"}", "{\"text\":\"a\",\"cycleId\":1}"))
            assertThat(send(post(create(book, cycle)).header("Idempotency-Key", UUID.randomUUID().toString()), body, owner).getStatus())
                .as(body.substring(0, Math.min(60, body.length()))).isEqualTo(400);
        assertThat(send(post(create(book, cycle)).header("Idempotency-Key", UUID.randomUUID().toString()),
            "{\"text\":\"a\",\"quotedOn\":\"2026-12-21\"}", owner).getStatus()).as("a future day").isEqualTo(422);
        assertThat(send(post(create(book, cycle)), "{\"text\":\"a\"}", owner).getStatus()).as("Idempotency-Key is required").isEqualTo(428);
        quote(book, cycle, "{\"text\":\"" + "a".repeat(2000) + "\",\"page\":100000}");
        assertThat(count(cycle)).isEqualTo(1);

        long game = add(MediaType.GAME, owner);
        long played = created(post(library(game) + "/game-sessions"), "{\"minutes\":30}", owner).path("cycle").path("id").asLong();
        MockHttpServletResponse wrong = send(post(create(game, played)).header("Idempotency-Key", UUID.randomUUID().toString()), "{\"text\":\"a\"}", owner);
        assertThat(wrong.getStatus()).as("only books").isEqualTo(422);
        assertThat(wrong.getContentAsString()).contains("WRONG_MEDIA_TYPE");
    }

    @Test
    void creatingWithTheSameKeyReplaysAndAGoneQuoteIsNotRecreated() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        String key = UUID.randomUUID().toString();
        String body = "{\"text\":\"Uma vez só\",\"page\":3}";
        JsonNode first = json.readTree(send(post(create(book, cycle)).header("Idempotency-Key", key), body, owner).getContentAsString());
        MockHttpServletResponse again = send(post(create(book, cycle)).header("Idempotency-Key", key), body, owner);
        assertThat(again.getStatus()).isEqualTo(201);
        assertThat(json.readTree(again.getContentAsString()).path("id").asLong()).isEqualTo(first.path("id").asLong());
        assertThat(count(cycle)).isEqualTo(1);
        assertThat(send(post(create(book, cycle)).header("Idempotency-Key", key), "{\"text\":\"Outra\"}", owner).getStatus()).isEqualTo(409);

        assertThat(send(delete(quotes(book) + "/" + first.path("id").asLong()).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(send(post(create(book, cycle)).header("Idempotency-Key", key), body, owner).getStatus()).as("already deleted").isEqualTo(410);
        assertThat(count(cycle)).isZero();
    }

    @Test
    void aQuoteIsEditedAndDeletedByItsVersion() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        JsonNode created = quote(book, cycle, "{\"text\":\"Rascunho\",\"page\":3,\"quotedOn\":\"2026-12-02\"}");
        String path = quotes(book) + "/" + created.path("id").asLong();

        assertThat(send(put(path), "{\"text\":\"Sem versão\"}", owner).getStatus()).isEqualTo(428);
        JsonNode edited = ok(put(path).header("If-Match", match(0)), "{\"text\":\"Corrigida\"}", owner);
        assertThat(edited.path("text").asString()).isEqualTo("Corrigida");
        assertThat(edited.path("page").isNull()).as("the page was cleared").isTrue();
        assertThat(edited.path("quotedOn").asString()).as("without a day, the quote keeps its own").isEqualTo("2026-12-02");
        assertThat(edited.path("version").asLong()).isEqualTo(1);

        MockHttpServletResponse stale = send(put(path).header("If-Match", match(0)), "{\"text\":\"Atrasada\"}", owner);
        assertThat(stale.getStatus()).isEqualTo(409);
        assertThat(stale.getContentAsString()).contains("VERSION_CONFLICT").doesNotContain("Atrasada");
        assertThat(send(put(path).header("If-Match", match(1)), "{\"text\":\"a\",\"quotedOn\":\"2026-12-21\"}", owner).getStatus()).isEqualTo(422);
        assertThat(send(delete(path), null, owner).getStatus()).isEqualTo(428);
        assertThat(send(delete(path).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(409);
        assertThat(only(ok(get(quotes(book)), null, owner).path("content")).path("text").asString()).isEqualTo("Corrigida");
        assertThat(send(delete(path).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);
        assertThat(send(delete(path).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(404);
    }

    @Test
    void discardingACycleDeletesOnlyItsQuotes() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long first = read(book, 40);
        quote(book, first, "{\"text\":\"Do primeiro\"}");
        long second = reread(book);
        quote(book, second, "{\"text\":\"Do segundo\"}");
        quote(book, second, "{\"text\":\"Também do segundo\"}");
        long another = add(MediaType.BOOK, owner);
        long anotherCycle = read(another, 10);
        quote(another, anotherCycle, "{\"text\":\"De outro livro\"}");

        assertThat(send(delete(library(book) + "/cycles/" + second).header("If-Match", match(version(book))), null, owner).getStatus()).isEqualTo(200);

        assertThat(only(ok(get(quotes(book)), null, owner).path("content")).path("text").asString()).isEqualTo("Do primeiro");
        assertThat(count(second)).isZero();
        assertThat(count(first)).isEqualTo(1);
        assertThat(count(anotherCycle)).isEqualTo(1);
    }

    @Test
    void aQuoteAddedMeanwhileMakesAStaleDiscardOrRemovalConflictInsteadOfErasingIt() throws Exception {
        long book = add(MediaType.BOOK, owner);
        read(book, 40);
        long second = reread(book);
        long seen = version(book);
        String activity = ok(get(library(book)), null, owner).path("entry").path("lastActivityAt").asString();
        quote(book, second, "{\"text\":\"De outra aba\"}");

        assertThat(send(delete(library(book) + "/cycles/" + second).header("If-Match", match(seen)), null, owner).getStatus()).isEqualTo(409);
        assertThat(send(delete(library(book)).header("If-Match", match(seen)), null, owner).getStatus()).isEqualTo(409);
        assertThat(count(second)).isEqualTo(1);
        assertThat(ok(get(library(book)), null, owner).path("entry").path("lastActivityAt").asString())
            .as("a quote is not consumption").isEqualTo(activity);
    }

    @Test
    void removingTheEntryOrTheAccountDeletesTheQuotes() throws Exception {
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        quote(book, cycle, "{\"text\":\"Some com o item\"}");
        assertThat(send(delete(library(book)).header("If-Match", match(version(book))), null, owner).getStatus()).isEqualTo(204);
        assertThat(count(cycle)).isZero();

        long theirs = add(MediaType.BOOK, other);
        long theirCycle = created(post(library(theirs) + "/reading-sessions"), "{\"startPage\":0,\"endPage\":5}", other).path("cycle").path("id").asLong();
        created(post(create(theirs, theirCycle)), "{\"text\":\"Some com a conta\"}", other);
        long mine = add(MediaType.BOOK, owner);
        long myCycle = read(mine, 40);
        quote(mine, myCycle, "{\"text\":\"Fica\"}");
        Long account = db.queryForObject("select user_id from library_entry where id = ?", Long.class, theirs);
        db.update("delete from creation_receipts where user_id = ?", account);
        db.update("delete from users where id = ?", account);
        assertThat(count(theirCycle)).isZero();
        assertThat(count(myCycle)).isEqualTo(1);
    }

    @Test
    void everyRouteAnswers404ForAnotherAccountAndForAQuoteOfAnotherEntry() throws Exception {
        long theirs = add(MediaType.BOOK, owner);
        long cycle = read(theirs, 40);
        JsonNode quote = quote(theirs, cycle, "{\"text\":\"Só minha\"}");
        long id = quote.path("id").asLong();
        long intruderBook = add(MediaType.BOOK, other);
        long intruderCycle = created(post(library(intruderBook) + "/reading-sessions"), "{\"startPage\":0,\"endPage\":5}", other).path("cycle").path("id").asLong();

        String body = "{\"text\":\"Invadida\"}";
        String key = UUID.randomUUID().toString();
        for (MockHttpServletRequestBuilder request : List.of(
                get(quotes(theirs)),
                post(create(theirs, cycle)).header("Idempotency-Key", key).contentType("application/json").content(body),
                post(create(intruderBook, cycle)).header("Idempotency-Key", key).contentType("application/json").content(body),
                post(create(theirs, intruderCycle)).header("Idempotency-Key", key).contentType("application/json").content(body),
                put(quotes(theirs) + "/" + id).header("If-Match", match(0)).contentType("application/json").content(body),
                put(quotes(intruderBook) + "/" + id).header("If-Match", match(0)).contentType("application/json").content(body),
                delete(quotes(theirs) + "/" + id).header("If-Match", match(0)),
                delete(quotes(intruderBook) + "/" + id).header("If-Match", match(0))))
            assertThat(send(request, null, other).getStatus()).isEqualTo(404);

        long sibling = add(MediaType.BOOK, owner);
        assertThat(send(delete(quotes(sibling) + "/" + id).header("If-Match", match(0)), null, owner).getStatus()).as("not a quote of that entry").isEqualTo(404);
        JsonNode intact = only(ok(get(quotes(theirs)), null, owner).path("content"));
        assertThat(intact.path("text").asString()).isEqualTo("Só minha");
        assertThat(intact.path("version").asLong()).isZero();
        assertThat(ok(get(quotes(intruderBook)), null, other).path("content")).isEmpty();
    }

    @Test
    void theQuotesTheDetailAndTheListReadInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        for (int i = 0; i < 2; i++) quote(book, cycle, "{\"text\":\"Trecho " + i + "\"}");
        long few = queries(stats, quotes(book) + "?size=2");
        long detail = queries(stats, library(book));
        long list = queries(stats, "/api/v1/entertainment/library");

        for (int i = 0; i < 6; i++) quote(book, cycle, "{\"text\":\"Mais " + i + "\"}");
        for (int i = 0; i < 4; i++) {
            long more = add(MediaType.BOOK, owner);
            quote(more, read(more, 12), "{\"text\":\"De outro\"}");
        }
        assertThat(queries(stats, quotes(book) + "?size=5")).isEqualTo(few);
        assertThat(queries(stats, library(book))).isEqualTo(detail);
        assertThat(queries(stats, "/api/v1/entertainment/library")).isEqualTo(list);
    }

    @Test
    void theTextNeverReachesTheLog(CapturedOutput output) throws Exception {
        long book = add(MediaType.BOOK, owner);
        long cycle = read(book, 40);
        String secret = "trecho-pessoal-" + UUID.randomUUID();
        JsonNode created = quote(book, cycle, "{\"text\":\"" + secret + "\"}");
        String path = quotes(book) + "/" + created.path("id").asLong();
        send(put(path).header("If-Match", match(9)), "{\"text\":\"" + secret + "\"}", owner);
        send(put(path).header("If-Match", match(0)), "{\"text\":\"" + secret + "\",\"page\":0}", owner);
        send(put(path).header("If-Match", match(0)), "{\"text\":\"" + secret, owner);
        assertThat(output.getAll()).doesNotContain(secret);
    }

    /** Logs a reading up to {@code page} and returns the cycle it belongs to. */
    private long read(long book, int page) throws Exception {
        return created(post(library(book) + "/reading-sessions"), "{\"startPage\":0,\"endPage\":" + page + "}", owner).path("cycle").path("id").asLong();
    }

    /** Finishes the current cycle and opens the next one, as Reler does. */
    private long reread(long book) throws Exception {
        JsonNode done = ok(patch(library(book)).header("If-Match", match(version(book))), "{\"status\":\"COMPLETED\"}", owner);
        return ok(post(library(book) + "/cycles").header("If-Match", match(done.path("version").asLong())), null, owner)
            .path("cycle").path("id").asLong();
    }

    private JsonNode quote(long book, long cycle, String body) throws Exception {
        return created(post(create(book, cycle)), body, owner);
    }

    private long version(long entry) throws Exception {
        return ok(get(library(entry)), null, owner).path("entry").path("version").asLong();
    }

    private long count(long cycle) {
        return db.queryForObject("select count(*) from cycle_quote where cycle_id = ?", Long.class, cycle);
    }

    private long queries(Statistics stats, String route) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        ok(get(route), null, owner);
        return stats.getPrepareStatementCount();
    }

    private long add(MediaType type, RequestPostProcessor as) throws Exception {
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        media.with(item("fake-media", externalId, type, "Obra " + externalId, EntertainmentQuotesPostgresTest::pages));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"fake-media\",\"externalId\":\""
            + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private static CatalogItem pages(CatalogItem i) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), List.of(), null, null,
            List.of(), List.of(), 264, null, null, false, null, List.of());
    }

    private static JsonNode only(JsonNode array) {
        assertThat(array).hasSize(1);
        return array.get(0);
    }

    private static String match(long version) {
        return "\"" + version + "\"";
    }

    private static String library(long entry) {
        return "/api/v1/entertainment/library/" + entry;
    }

    private static String quotes(long entry) {
        return library(entry) + "/quotes";
    }

    private static String create(long entry, long cycle) {
        return library(entry) + "/cycles/" + cycle + "/quotes";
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
