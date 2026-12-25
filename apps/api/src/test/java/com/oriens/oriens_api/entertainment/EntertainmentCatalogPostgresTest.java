package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Task #223: the catalog foundation with fake adapters. Movies and series come from "fake-video", games from
 * "fake-games"; anime names an adapter that is not a bean and books have no property, as with a missing key.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-entertainment-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-entertainment-project",
    "oriens.entertainment.providers.movie=fake-video",
    "oriens.entertainment.providers.series=fake-video",
    "oriens.entertainment.providers.game=fake-games",
    "oriens.entertainment.providers.anime=tmdb"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentCatalogPostgresTest {
    @TestConfiguration
    static class Adapters {
        @Bean FakeCatalogProvider fakeVideo() { return new FakeCatalogProvider("fake-video"); }
        @Bean FakeCatalogProvider fakeGames() { return new FakeCatalogProvider("fake-games"); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired @Qualifier("fakeVideo") FakeCatalogProvider video;
    @Autowired @Qualifier("fakeGames") FakeCatalogProvider games;

    private RequestPostProcessor signedIn;

    @BeforeEach
    void setup() {
        video.reset();
        games.reset();
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        signedIn = SignedIn.as(users.save(user).getEmail(), "USER");
    }

    @Test
    void searchWithOneSourceFailingReturnsTheOtherGroupsAndFlagsTheFailedOne() throws Exception {
        video.with(item("fake-video", "movie:" + UUID.randomUUID(), MediaType.MOVIE, "Frieren: o filme"));
        games.failing(FakeCatalogProvider.down());

        mvc.perform(get("/api/v1/entertainment/search").param("q", "frieren " + UUID.randomUUID())
                .param("types", "MOVIE", "GAME").with(signedIn))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.groups.length()").value(2))
            .andExpect(jsonPath("$.groups[0].type").value("MOVIE"))
            .andExpect(jsonPath("$.groups[0].status").value("OK"))
            .andExpect(jsonPath("$.groups[0].items[0].title").value("Frieren: o filme"))
            .andExpect(jsonPath("$.groups[0].items[0].images.cover").value("https://image.tmdb.org/t/p/w342/a.jpg"))
            .andExpect(jsonPath("$.groups[0].items[0].authors.length()").value(0))
            .andExpect(jsonPath("$.groups[1].type").value("GAME"))
            .andExpect(jsonPath("$.groups[1].status").value("FAILED"))
            .andExpect(jsonPath("$.groups[1].message").value("Jogos indisponíveis no momento."));
    }

    @Test
    void typeWithoutKeyAnswers503AndTheRestOfTheSearchStillWorks() throws Exception {
        mvc.perform(get("/api/v1/entertainment/search").param("q", "duna").param("types", "BOOK").with(signedIn))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.code").value("TEMPORARILY_UNAVAILABLE"));
        mvc.perform(get("/api/v1/entertainment/search").param("q", "duna").param("types", "ANIME").with(signedIn))
            .andExpect(status().isServiceUnavailable());
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"BOOK\",\"provider\":\"google-books\",\"externalId\":\"abc\"}"))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.code").value("TEMPORARILY_UNAVAILABLE"));
        mvc.perform(get("/api/v1/entertainment/search").param("q", "duna " + UUID.randomUUID()).with(signedIn))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.groups.length()").value(5))
            .andExpect(jsonPath("$.groups[2].type").value("ANIME"))
            .andExpect(jsonPath("$.groups[2].status").value("UNAVAILABLE"))
            .andExpect(jsonPath("$.groups[4].status").value("UNAVAILABLE"))
            .andExpect(jsonPath("$.groups[4].message").value("Livros indisponíveis no momento."));
    }

    @Test
    void resolvingTheSameItemTwiceDoesNotDuplicate() throws Exception {
        String id = "movie:" + UUID.randomUUID();
        video.with(item("fake-video", id, MediaType.MOVIE, "Frieren: o filme", i -> new CatalogItem(i.ref(), i.type(), i.title(),
            "Sousou no Frieren", "<p>Uma <b>elfa</b> &amp; amigos.</p><script>x()</script>", LocalDate.of(2026, 3, 20), 2026,
            new ImageSet("https://image.tmdb.org/t/p/w342/a.jpg", "https://evil.example/b.jpg", "http://image.tmdb.org/t/p/w1280/c.jpg"),
            List.of("Fantasia"), new BigDecimal("8.7"), 120, null, null, null, null, null, false, null, List.of())));

        JsonNode first = resolve("MOVIE", "fake-video", id);
        JsonNode second = resolve("MOVIE", "fake-video", id);

        assertThat(second.path("id").asLong()).isEqualTo(first.path("id").asLong());
        assertThat(db.queryForObject("select count(*) from media_external_ref where provider = 'fake-video' and external_id = ?",
            Integer.class, id)).isEqualTo(1);
        assertThat(db.queryForObject("select count(*) from media_item where id = ?", Integer.class, first.path("id").asLong())).isEqualTo(1);
        assertThat(video.detailCalls).as("details cached for 24 h").hasValue(1);

        assertThat(first.path("title").asString()).isEqualTo("Frieren: o filme");
        assertThat(first.path("description").asString()).isEqualTo("Uma elfa & amigos.");
        assertThat(first.path("images").path("cover").asString()).isEqualTo("https://image.tmdb.org/t/p/w342/a.jpg");
        assertThat(first.path("images").path("coverLarge").isNull()).as("host outside the allowlist").isTrue();
        assertThat(first.path("images").path("banner").isNull()).as("plain HTTP").isTrue();
        assertThat(db.queryForObject("select cover_large_url is null and banner_url is null from media_item where id = ?",
            Boolean.class, first.path("id").asLong())).isTrue();
        assertThat(first.path("externalRating").decimalValue()).isEqualByComparingTo("8.70");
        assertThat(first.path("genres").get(0).asString()).isEqualTo("Fantasia");
        assertThat(first.path("ref").path("externalId").asString()).isEqualTo(id);
    }

    @Test
    void concurrentFirstResolutionsKeepOneItem() throws Exception {
        String id = "tv:" + UUID.randomUUID();
        video.with(item("fake-video", id, MediaType.SERIES, "Frieren"));
        int calls = 6;
        ExecutorService pool = Executors.newFixedThreadPool(calls);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<JsonNode>> results = new ArrayList<>();
        for (int i = 0; i < calls; i++) results.add(pool.submit(() -> { start.await(); return resolve("SERIES", "fake-video", id); }));
        start.countDown();
        List<Long> ids = new ArrayList<>();
        for (Future<JsonNode> result : results) ids.add(result.get(30, TimeUnit.SECONDS).path("id").asLong());
        pool.shutdown();
        assertThat(ids).containsOnly(ids.getFirst());
        assertThat(db.queryForObject("select count(*) from media_external_ref where external_id = ?", Integer.class, id)).isEqualTo(1);
        assertThat(db.queryForObject("select count(*) from media_item where id = ?", Integer.class, ids.getFirst())).isEqualTo(1);
    }

    @Test
    void theClientOnlyNamesTheReference() throws Exception {
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"movie:1\",\"title\":\"Forjado\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"../../x?y\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors[0].field").value("externalId"));
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"..\"}"))
            .andExpect(status().isBadRequest());
        assertThat(video.detailCalls).hasValue(0);
    }

    @Test
    void unknownReferencesAndSourceFailuresAreReported() throws Exception {
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"movie:missing\"}"))
            .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-games\",\"externalId\":\"10\"}"))
            .andExpect(status().isNotFound());
        games.failing(FakeCatalogProvider.down());
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"GAME\",\"provider\":\"fake-games\",\"externalId\":\"" + UUID.randomUUID() + "\"}"))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.code").value("TEMPORARILY_UNAVAILABLE"));
    }

    @Test
    void catalogRoutesRequireASignedInAccount() throws Exception {
        mvc.perform(get("/api/v1/entertainment/search").param("q", "frieren")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/entertainment/items/resolve").with(SignedIn.csrf()).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"movie:1\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/entertainment/search").param("q", "frieren").with(SignedIn.as(UUID.randomUUID() + "@example.invalid", "USER")))
            .andExpect(status().isUnauthorized());
    }

    private JsonNode resolve(String type, String provider, String externalId) throws Exception {
        var response = mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"" + type + "\",\"provider\":\"" + provider + "\",\"externalId\":\"" + externalId + "\"}"))
            .andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return json.readTree(response.getContentAsString());
    }
}
