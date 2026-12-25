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
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.*;
import java.util.*;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Task #236: the Resumo's genres shared by the sources, the backlog evolution read from the STATUS records and the most
 * revisited entries, over the HTTP API with the product's today moving through December 2026 while another account
 * tracks the same kinds of items.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-advanced-summary-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-advanced-summary-project",
    "oriens.entertainment.providers.movie=fake-tmdb",
    "oriens.entertainment.providers.series=fake-tmdb",
    "oriens.entertainment.providers.anime=fake-tmdb",
    "oriens.entertainment.providers.game=fake-igdb",
    "oriens.entertainment.providers.book=fake-books"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentAdvancedSummaryPostgresTest {
    /** The product's clock, moved by the test from one day to the next. */
    static final class MovingClock extends Clock {
        private volatile Instant now = moment(TODAY);

        void on(LocalDate day) { now = moment(day); }

        private static Instant moment(LocalDate day) { return day.atTime(12, 0).atZone(ZoneId.of("America/Recife")).toInstant(); }

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }

    @TestConfiguration
    static class Setup {
        @Bean FakeCatalogProvider fakeTmdb() { return new FakeCatalogProvider("fake-tmdb"); }
        @Bean FakeCatalogProvider fakeIgdb() { return new FakeCatalogProvider("fake-igdb"); }
        @Bean FakeCatalogProvider fakeBooks() { return new FakeCatalogProvider("fake-books"); }
        @Bean @Primary MovingClock movingClock() { return new MovingClock(); }
    }

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired MovingClock clock;
    @Autowired EntityManagerFactory emf;
    @Autowired List<FakeCatalogProvider> sources;

    private RequestPostProcessor owner;
    private RequestPostProcessor other;

    @BeforeEach
    void setup() {
        clock.on(TODAY);
        owner = SignedIn.as(user().getEmail(), "USER");
        other = SignedIn.as(user().getEmail(), "USER");
    }

    @Test
    void scienceFictionFromTmdbAndIgdbAddsUpAndAnotherAccountNeverEntersTheGenres() throws Exception {
        long movie = add(MediaType.MOVIE, List.of("Science Fiction", "Drama"), owner);
        ok(post(path(movie, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        long game = add(MediaType.GAME, List.of("Science fiction", "Role-playing (RPG)"), owner);
        created(post(path(game, "/game-sessions")), "{\"minutes\":60,\"playedOn\":\"2026-12-03\"}", owner);
        long book = add(MediaType.BOOK, List.of("Fiction / Science Fiction / General"), owner);
        created(post(path(book, "/reading-sessions")), "{\"startPage\":0,\"endPage\":30,\"readOn\":\"2026-12-04\"}", owner);
        long cards = add(MediaType.GAME, List.of("Card & Board Game"), owner);
        created(post(path(cards, "/game-sessions")), "{\"minutes\":20,\"playedOn\":\"2026-12-05\"}", owner);
        // Planned only, and consumed in November only: neither is consumed in December.
        add(MediaType.MOVIE, List.of("Western"), owner);
        long november = add(MediaType.MOVIE, List.of("Horror"), owner);
        ok(post(path(november, "/watch")), "{\"watchedOn\":\"2026-11-15\"}", owner);
        // The other account consumes science fiction and drama in the same days.
        for (int k = 0; k < 3; k++) {
            long theirs = add(MediaType.MOVIE, List.of("Science Fiction", "Drama"), other);
            ok(post(path(theirs, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", other);
        }

        JsonNode genres = summary("MONTH", owner).path("genres");

        assertThat(genres).extracting(g -> g.path("genre").asString(), g -> g.path("label").asString(), g -> g.path("entries").asInt())
            .containsExactly(
                tuple("SCIENCE_FICTION", "Ficção científica", 3),
                tuple("DRAMA", "Drama", 1),
                tuple("RPG", "RPG", 1),
                tuple("OTHER", "Outros", 1));
        assertThat(summary("YEAR", owner).path("genres")).extracting(g -> g.path("genre").asString()).contains("HORROR");
        assertThat(summary("MONTH", other).path("genres")).extracting(g -> g.path("entries").asInt()).containsExactly(3, 3);
    }

    @Test
    void theBacklogEvolutionMatchesThePlannedEntriesCountedOnEachCutDay() throws Exception {
        Map<LocalDate, Integer> planned = new LinkedHashMap<>();
        on(1, () -> {
            add(MediaType.MOVIE, List.of(), owner);
            add(MediaType.MOVIE, List.of(), owner);
            add(MediaType.BOOK, List.of(), owner);
        }, planned);
        long started = entries(owner).get(0);
        on(5, () -> status(started, "IN_PROGRESS", owner), planned);
        on(8, () -> add(MediaType.GAME, List.of(), owner), planned);
        long dropped = entries(owner).get(1);
        on(10, () -> status(dropped, "DROPPED", owner), planned);
        on(12, () -> status(started, "PLANNED", owner), planned);
        on(16, () -> {
            // Added today and watched on 02/12: it was never planned on any of the cut days.
            long late = add(MediaType.MOVIE, List.of(), owner);
            ok(post(path(late, "/watch")), "{\"watchedOn\":\"2026-12-02\"}", owner);
        }, planned);
        // The other account plans and starts items on the same days.
        clock.on(LocalDate.of(2026, 12, 3));
        for (int k = 0; k < 4; k++) add(MediaType.MOVIE, List.of(), other);
        on(20, () -> status(entries(other).get(0), "IN_PROGRESS", other), planned);

        JsonNode summary = summary("MONTH", owner);
        JsonNode points = summary.path("backlogTimeline");
        assertThat(points).hasSize(20);
        for (Map.Entry<LocalDate, Integer> cut : planned.entrySet())
            assertThat(points.get(cut.getKey().getDayOfMonth() - 1).path("planned").asInt()).as("on %s", cut.getKey()).isEqualTo(cut.getValue());
        assertThat(planned.values()).containsExactly(3, 2, 3, 2, 3, 3, 3);
        assertThat(points.get(19).path("planned").asInt()).as("today, as the Backlog indicator").isEqualTo(summary.path("backlog").asInt());
        assertThat(points.get(6).path("planned").asInt()).as("07/12 keeps the 05/12 count").isEqualTo(2);

        JsonNode year = summary("YEAR", owner).path("backlogTimeline");
        assertThat(year).hasSize(12);
        assertThat(year.get(10).path("planned").asInt()).isZero();
        assertThat(year.get(11).path("planned").asInt()).isEqualTo(3);
        JsonNode all = summary("ALL", owner).path("backlogTimeline");
        assertThat(all).hasSize(1);
        assertThat(all.get(0).path("start").asString()).isEqualTo("2026-01-01");
        assertThat(summary("MONTH", other).path("backlogTimeline").get(19).path("planned").asInt()).isEqualTo(3);
    }

    @Test
    void mostRevisitedCountsTheCyclesOfTheReconsumptionInThePeriod() throws Exception {
        long thrice = watchedTimes(3, "2026-12-01", "2026-12-10", "2026-12-18", owner);
        long twice = watchedTimes(2, "2026-11-01", "2026-12-15", null, owner);
        long once = watchedTimes(1, "2026-12-02", null, null, owner);
        // Revisited in November only: out of December, in the year.
        clock.on(LocalDate.of(2026, 11, 20));
        long november = watchedTimes(2, "2026-11-05", "2026-11-20", null, owner);
        clock.on(TODAY);
        watchedTimes(4, "2026-12-01", "2026-12-02", "2026-12-03", other);
        clock.on(TODAY);

        JsonNode month = summary("MONTH", owner).path("revisited");
        assertThat(month).extracting(r -> r.path("entryId").asLong()).containsExactly(thrice, twice);
        assertThat(month).extracting(r -> r.path("cycles").asInt()).containsExactly(3, 2);
        assertThat(month.get(0).path("item").path("type").asString()).isEqualTo("MOVIE");
        assertThat(month).extracting(r -> r.path("entryId").asLong()).doesNotContain(once);

        JsonNode year = summary("YEAR", owner).path("revisited");
        assertThat(year).extracting(r -> r.path("entryId").asLong()).containsExactly(thrice, twice, november);
        assertThat(summary("MONTH", other).path("revisited")).extracting(r -> r.path("cycles").asInt()).containsExactly(4);
    }

    @Test
    void anEmptyAccountHasNoGenresNoRevisitsAndAFlatBacklog() throws Exception {
        JsonNode empty = summary("MONTH", owner);
        assertThat(empty.path("genres")).isEmpty();
        assertThat(empty.path("revisited")).isEmpty();
        assertThat(empty.path("backlogTimeline")).hasSize(20).allMatch(p -> p.path("planned").asInt() == 0);
    }

    @Test
    void genresBacklogAndRevisitsReadInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        watchedTimes(2, "2026-12-01", "2026-12-10", null, owner);
        add(MediaType.BOOK, List.of("Fantasy"), owner);
        long few = queries(stats);
        for (int k = 0; k < 4; k++) {
            watchedTimes(3, "2026-12-01", "2026-12-05", "2026-12-12", owner);
            add(MediaType.GAME, List.of("Shooter", "Indie"), owner);
            add(MediaType.BOOK, List.of("Poetry"), owner);
        }
        long many = queries(stats);
        assertThat(many).isEqualTo(few);
    }

    private interface Step { void run() throws Exception; }

    /** Runs the step on that day of December 2026 and keeps the Backlog indicator (entries PLANNED now) of that day. */
    private void on(int day, Step step, Map<LocalDate, Integer> planned) throws Exception {
        LocalDate date = LocalDate.of(2026, 12, day);
        clock.on(date);
        step.run();
        planned.put(date, summary("MONTH", owner).path("backlog").asInt());
    }

    /** A movie watched on each date, reopened (Reassistir) between them; returns the entry. */
    private long watchedTimes(int cycles, String first, String second, String third, RequestPostProcessor as) throws Exception {
        long entry = add(MediaType.MOVIE, List.of("Drama"), as);
        String[] days = {first, second, third, "2026-12-04"};
        for (int k = 0; k < cycles; k++) {
            JsonNode watched = ok(post(path(entry, "/watch")), "{\"watchedOn\":\"" + days[k] + "\"}", as);
            if (k + 1 < cycles) {
                clock.on(LocalDate.parse(days[k + 1]));
                ok(post(path(entry, "/cycles")).header("If-Match", "\"" + watched.path("version").asLong() + "\""), null, as);
            }
        }
        return entry;
    }

    private void status(long entry, String status, RequestPostProcessor as) throws Exception {
        long version = ok(get(path(entry, "")), null, as).path("entry").path("version").asLong();
        ok(patch(path(entry, "")).header("If-Match", "\"" + version + "\""), "{\"status\":\"" + status + "\"}", as);
    }

    private List<Long> entries(RequestPostProcessor as) throws Exception {
        List<Long> ids = new ArrayList<>();
        ok(get("/api/v1/entertainment/library"), null, as)
            .path("content").forEach(e -> ids.add(e.path("id").asLong()));
        ids.sort(Comparator.naturalOrder());
        return ids;
    }

    private JsonNode summary(String period, RequestPostProcessor as) throws Exception {
        return ok(get("/api/v1/entertainment/summary").param("period", period), null, as);
    }

    private long queries(Statistics stats) throws Exception {
        stats.setStatisticsEnabled(true);
        stats.clear();
        summary("MONTH", owner);
        return stats.getPrepareStatementCount();
    }

    private long add(MediaType type, List<String> genres, RequestPostProcessor as) throws Exception {
        FakeCatalogProvider source = source(type);
        String externalId = type.name().toLowerCase(Locale.ROOT) + ":" + UUID.randomUUID();
        source.with(item(source.id(), externalId, type, "Obra " + externalId, i -> genres(i, genres)));
        long item = ok(post("/api/v1/entertainment/items/resolve"), "{\"type\":\"" + type + "\",\"provider\":\"" + source.id()
            + "\",\"externalId\":\"" + externalId + "\"}", as).path("id").asLong();
        return created(post("/api/v1/entertainment/library"), "{\"mediaItemId\":" + item + "}", as).path("id").asLong();
    }

    private FakeCatalogProvider source(MediaType type) {
        String id = switch (type) {
            case GAME -> "fake-igdb";
            case BOOK -> "fake-books";
            default -> "fake-tmdb";
        };
        return sources.stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }

    private static CatalogItem genres(CatalogItem i, List<String> genres) {
        return new CatalogItem(i.ref(), i.type(), i.title(), null, null, null, 2026, i.images(), genres, null, 100,
            List.of(), List.of(), i.type() == MediaType.BOOK ? 300 : null, null, null, false, null, List.of());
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
