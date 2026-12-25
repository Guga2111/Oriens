package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.AgeRating;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.domain.MediaGenre;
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
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

import static com.oriens.oriens_api.entertainment.FakeCatalogProvider.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Task #238: the discovery routes with fake adapters. Movies discover through "fake-video"; games name an adapter
 * that is not a bean, as with a missing key. Each test asks for its own page, so the shared cache never answers it.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-entertainment-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-entertainment-project",
    "oriens.entertainment.providers.movie=fake-video",
    "oriens.entertainment.providers.series=fake-video",
    "oriens.entertainment.providers.game=igdb"
})
@AutoConfigureMockMvc
@PostgresTest
class EntertainmentDiscoverPostgresTest {
    private static final DiscoverCapabilities MOVIES = new DiscoverCapabilities(
        DiscoverCapabilities.genres(List.of(MediaGenre.ACTION, MediaGenre.FANTASY)), false, false, true,
        List.of(AgeRating.values()), List.of(), true, true, List.of(Order.POPULARITY, Order.RATING), true);

    @TestConfiguration
    static class Adapters {
        @Bean FakeCatalogProvider fakeVideo() { return new FakeCatalogProvider("fake-video"); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired @Qualifier("fakeVideo") FakeCatalogProvider video;

    private RequestPostProcessor signedIn;

    @BeforeEach
    void setup() {
        video.reset();
        video.discovering(MediaType.MOVIE, MOVIES);
        signedIn = account();
    }

    @Test
    void sourcesCarryEachTypesFiltersWithLabelsOrWhyItCannotDiscover() throws Exception {
        mvc.perform(get("/api/v1/entertainment/discover/sources").with(signedIn))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(5))
            .andExpect(jsonPath("$[0].type").value("MOVIE"))
            .andExpect(jsonPath("$[0].status").value("OK"))
            .andExpect(jsonPath("$[0].capabilities.genres[1].id").value("FANTASY"))
            .andExpect(jsonPath("$[0].capabilities.genres[1].label").value("Fantasia"))
            .andExpect(jsonPath("$[0].capabilities.ageRatings[0]").value("L"))
            .andExpect(jsonPath("$[0].capabilities.orders[0]").value("POPULARITY"))
            .andExpect(jsonPath("$[1].status").value("UNAVAILABLE"))
            .andExpect(jsonPath("$[3].type").value("GAME"))
            .andExpect(jsonPath("$[3].status").value("UNAVAILABLE"))
            .andExpect(jsonPath("$[3].message").value("Jogos indisponíveis no momento."))
            .andExpect(jsonPath("$[3].capabilities").doesNotExist());
    }

    @Test
    void aPageCarriesOnlyTheCallersOwnEntriesAndTheSourcesRating() throws Exception {
        String id = "movie:" + UUID.randomUUID();
        video.with(item("fake-video", id, MediaType.MOVIE, "Duna: Parte Dois"));
        long mediaItem = json.readTree(mvc.perform(post("/api/v1/entertainment/items/resolve").with(signedIn).contentType("application/json")
                .content("{\"type\":\"MOVIE\",\"provider\":\"fake-video\",\"externalId\":\"" + id + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("id").asLong();
        mvc.perform(post("/api/v1/entertainment/library").with(signedIn).header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json").content("{\"mediaItemId\":" + mediaItem + "}"))
            .andExpect(status().isCreated());

        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("genre", "FANTASY", "ACTION")
                .param("ageRating", "AGE_12").param("ratingMin", "6.5").param("page", "2").with(signedIn))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.type").value("MOVIE"))
            .andExpect(jsonPath("$.page").value(2))
            .andExpect(jsonPath("$.hasMore").value(false))
            .andExpect(jsonPath("$.items[0].title").value("Duna: Parte Dois"))
            .andExpect(jsonPath("$.items[0].entry.status").value("PLANNED"));
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("genre", "FANTASY", "ACTION")
                .param("ageRating", "AGE_12").param("ratingMin", "6.5").param("page", "2").with(account()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].title").value("Duna: Parte Dois"))
            .andExpect(jsonPath("$.items[0].entry").doesNotExist());
        assertThat(video.discoverCalls).as("the second account reads the shared cache").hasValue(1);
    }

    @Test
    void valuesOutsideTheWhitelistsOrTheSourceAre400AndNeverReachTheSource() throws Exception {
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("platform", "PC").with(signedIn))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.errors[0].field").value("platform"));
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("genre", "28|35").with(signedIn))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("ratingMin", "6.3").with(signedIn))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors[0].field").value("ratingMin"));
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("page", "999").with(signedIn))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("order", "TITLE").with(signedIn))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors[0].field").value("order"));
        mvc.perform(get("/api/v1/entertainment/discover").with(signedIn)).andExpect(status().isBadRequest());
        assertThat(video.discoverCalls).hasValue(0);
    }

    @Test
    void aSourceWithoutKeyOrFailingIs503AndOtherTypesStillDiscover() throws Exception {
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "GAME").with(signedIn))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.code").value("TEMPORARILY_UNAVAILABLE"))
            .andExpect(jsonPath("$.detail").value("Jogos indisponíveis no momento."));
        video.failing(FakeCatalogProvider.down());
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE").param("page", "3").with(signedIn))
            .andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.detail").value("Filmes indisponíveis no momento. Tente de novo."));
        assertThat(video.discoverCalls).as("no retry loop").hasValue(1);
    }

    @Test
    void discoveryRequiresASignedInAccount() throws Exception {
        mvc.perform(get("/api/v1/entertainment/discover").param("type", "MOVIE")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/entertainment/discover/sources")).andExpect(status().isUnauthorized());
    }

    private RequestPostProcessor account() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        return SignedIn.as(users.save(user).getEmail(), "USER");
    }
}
