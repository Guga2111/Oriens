package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.application.MediaCatalog;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.*;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-entertainment-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-entertainment-project",
    "oriens.entertainment.providers.movie=fake-video",
    "oriens.entertainment.providers.game=fake-games",
    "oriens.entertainment.providers.book=fake-books"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentReleasesPostgresTest {
    private static final String ROUTE = "/api/v1/entertainment/releases";
    private static final String LIBRARY = "/api/v1/entertainment/library";
    private static final LocalDate NEXT = LocalDate.of(2026, 3, 27);

    @TestConfiguration
    static class Setup {
        @Bean FakeCatalogProvider fakeVideo() { return new FakeCatalogProvider("fake-video"); }
        @Bean FakeCatalogProvider fakeGames() { return new FakeCatalogProvider("fake-games"); }
        @Bean FakeCatalogProvider fakeBooks() { return new FakeCatalogProvider("fake-books"); }
        @Bean @Primary Clock fixedClock() { return Clock.fixed(Instant.parse("2026-03-20T15:00:00Z"), ZoneOffset.UTC); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired MediaCatalog catalog;
    @Autowired EntityManagerFactory emf;
    @Autowired @Qualifier("fakeVideo") FakeCatalogProvider video;
    @Autowired @Qualifier("fakeGames") FakeCatalogProvider games;
    @Autowired @Qualifier("fakeBooks") FakeCatalogProvider books;

    private RequestPostProcessor owner;
    private RequestPostProcessor other;

    @BeforeEach
    void setup() {
        owner = user();
        other = user();
        video.reset();
        games.reset();
        books.reset();
    }

    @Test
    void myListShowsTheSeriesNinthEpisodeOnMarch27AndOnlyTheOwnersEligibleEntries() throws Exception {
        long series = add(item("tmdb", MediaType.SERIES, "Série em exibição", null,
            List.of(new SeasonInfo(2, 12, 8, NEXT))), owner);
        String watched = IntStream.rangeClosed(1, 8).mapToObj(number -> "{\"season\":2,\"episode\":" + number + "}")
            .collect(java.util.stream.Collectors.joining(","));
        long version = body(mvc.perform(post(LIBRARY + "/" + series + "/episodes").with(owner)
            .contentType("application/json").content("{\"episodes\":[" + watched + "]}"))
            .andExpect(status().isOk())).path("version").asLong();
        add(item("tmdb", MediaType.ANIME, "Anime não iniciado", null, List.of(new SeasonInfo(1, 12, 8, NEXT))), owner);
        add(item("fake-books", MediaType.BOOK, "Edição publicada hoje", NEXT.minusDays(7), List.of()), owner);
        add(item("fake-books", MediaType.BOOK, "Edição futura", NEXT.plusDays(1), List.of()), owner);
        add(item("fake-video", MediaType.MOVIE, "Estreia de outra pessoa", NEXT, List.of()), other);
        long dropped = add(item("fake-video", MediaType.MOVIE, "Filme abandonado", NEXT, List.of()), owner);
        mvc.perform(patch(LIBRARY + "/" + dropped).with(owner).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"status\":\"DROPPED\"}")).andExpect(status().isOk());

        mvc.perform(calendar("2026-03", "MY_LIST").with(owner)).andExpect(status().isOk())
            .andExpect(jsonPath("$.events.length()").value(2))
            .andExpect(jsonPath("$.events[0].entry.id").value(series))
            .andExpect(jsonPath("$.events[0].entry.awaitingRelease").value(true))
            .andExpect(jsonPath("$.events[0].release.date").value("2026-03-27"))
            .andExpect(jsonPath("$.events[0].release.season").value(2))
            .andExpect(jsonPath("$.events[0].release.episode").value(9))
            .andExpect(jsonPath("$.events[1].release.title").value("Edição futura"));
        mvc.perform(calendar("2026-03", "MY_LIST").param("types", "BOOK").with(owner)).andExpect(status().isOk())
            .andExpect(jsonPath("$.events.length()").value(1))
            .andExpect(jsonPath("$.events[0].release.title").value("Edição futura"));
        mvc.perform(calendar("2026-04", "MY_LIST").with(owner)).andExpect(status().isOk())
            .andExpect(jsonPath("$.events").isEmpty());
        mvc.perform(calendar("2026-03", "MY_LIST").with(other)).andExpect(status().isOk())
            .andExpect(jsonPath("$.events.length()").value(1))
            .andExpect(jsonPath("$.events[0].release.title").value("Estreia de outra pessoa"));
        mvc.perform(get(LIBRARY + "/" + series).with(other)).andExpect(status().isNotFound());
        mvc.perform(delete(LIBRARY + "/" + series).header("If-Match", "\"" + version + "\"").with(other))
            .andExpect(status().isNotFound());
        mvc.perform(get(LIBRARY + "/" + series).with(owner)).andExpect(status().isOk());
        assertThat(books.releaseCalls).hasValue(0);
        assertThat(books.detailCalls).hasValue(0);
        assertThat(books.searches).hasValue(0);
    }

    @Test
    void popularCachesOnlySuccessfulTypesAndProjectsMembershipForTheAuthenticatedAccount() throws Exception {
        CatalogItem film = item("fake-video", MediaType.MOVIE, "Filme em alta", LocalDate.of(2027, 2, 28), List.of());
        long id = add(film, owner);
        video.with(film).with(item("fake-video", MediaType.MOVIE, "Do mês seguinte", LocalDate.of(2027, 3, 1), List.of()));
        games.failing(FakeCatalogProvider.down());

        mvc.perform(calendar("2027-02", "POPULAR").param("types", "MOVIE", "GAME", "BOOK").with(owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.events.length()").value(1))
            .andExpect(jsonPath("$.events[0].entry.id").value(id)).andExpect(jsonPath("$.failedTypes[0]").value("GAME"));
        mvc.perform(calendar("2027-02", "POPULAR").param("types", "GAME").with(owner)).andExpect(status().isServiceUnavailable());
        games.reset();
        games.with(item("fake-games", MediaType.GAME, "Jogo em alta", LocalDate.of(2027, 2, 1), List.of()));
        mvc.perform(calendar("2027-02", "POPULAR").param("types", "MOVIE", "GAME").with(other))
            .andExpect(status().isOk()).andExpect(jsonPath("$.failedTypes").isEmpty())
            .andExpect(jsonPath("$.events[0].release.title").value("Jogo em alta"))
            .andExpect(jsonPath("$.events[1].release.title").value("Filme em alta"))
            .andExpect(jsonPath("$.events[1].entry").doesNotExist());
        mvc.perform(calendar("2027-03", "POPULAR").param("types", "MOVIE").with(other))
            .andExpect(status().isOk()).andExpect(jsonPath("$.events[0].release.title").value("Do mês seguinte"));
        assertThat(video.releaseCalls).hasValue(2);
        assertThat(games.releaseCalls).hasValue(1);
        assertThat(books.releaseCalls).hasValue(0);
    }

    @Test
    void calendarRejectsInvalidMonthsAndRequiresAuthentication() throws Exception {
        mvc.perform(calendar("2026-13", "MY_LIST").with(owner)).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors[0].field").value("month"));
        mvc.perform(calendar("2026-03", "MY_LIST")).andExpect(status().isUnauthorized());
    }

    @Test
    void increasingTheCalendarSizeDoesNotIncreaseQueries() throws Exception {
        add(item("fake-video", MediaType.MOVIE, "Estreia", NEXT, List.of()), owner);
        var stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.setStatisticsEnabled(true);
        try {
            stats.clear();
            mvc.perform(calendar("2026-03", "MY_LIST").with(owner)).andExpect(jsonPath("$.events.length()").value(1));
            long few = stats.getPrepareStatementCount();
            for (int i = 0; i < 19; i++) add(item("fake-video", MediaType.MOVIE, "Estreia " + i, NEXT, List.of()), owner);
            stats.clear();
            mvc.perform(calendar("2026-03", "MY_LIST").with(owner)).andExpect(jsonPath("$.events.length()").value(20));
            assertThat(stats.getPrepareStatementCount()).isEqualTo(few);
        } finally {
            stats.setStatisticsEnabled(false);
        }
    }

    private static CatalogItem item(String provider, MediaType type, String title, LocalDate date, List<SeasonInfo> seasons) {
        return new CatalogItem(new ExternalRef(provider, UUID.randomUUID().toString()), type, title, null, null, date, null,
            ImageSet.NONE, List.of(), null, null, seasons, List.of(), null, null, null, !seasons.isEmpty(), null, List.of());
    }

    private MockHttpServletRequestBuilder calendar(String month, String view) {
        return get(ROUTE).param("month", month).param("view", view);
    }

    private long add(CatalogItem snapshot, RequestPostProcessor as) throws Exception {
        long itemId = catalog.upsert(snapshot.ref(), snapshot).id();
        return body(mvc.perform(post(LIBRARY).with(as).header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content("{\"mediaItemId\":" + itemId + "}"))
            .andExpect(status().isCreated())).path("id").asLong();
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private RequestPostProcessor user() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        return SignedIn.as(users.save(user).getEmail(), "USER");
    }
}
