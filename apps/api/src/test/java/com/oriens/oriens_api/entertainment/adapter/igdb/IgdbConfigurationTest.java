package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogProviders;
import com.oriens.oriens_api.entertainment.application.EntertainmentProperties;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.time.Clock;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Task #227: the adapter exists only with both Twitch credentials, and games pick it by property. */
class IgdbConfigurationTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withUserConfiguration(IgdbConfiguration.class)
        .withBean(Clock.class, Clock::systemUTC);

    @Test
    void withoutBothCredentialsThereIsNoAdapter() {
        context.run(c -> assertThat(c).doesNotHaveBean(IgdbCatalogProvider.class));
        context.withPropertyValues("IGDB_CLIENT_ID=synthetic-id")
            .run(c -> assertThat(c).doesNotHaveBean(IgdbCatalogProvider.class));
        context.withPropertyValues("IGDB_CLIENT_ID=synthetic-id", "IGDB_CLIENT_SECRET= ")
            .run(c -> assertThat(c).doesNotHaveBean(IgdbCatalogProvider.class));
    }

    @Test
    void withBothCredentialsGamesComeFromIgdbWithoutCallingTwitchAtStartup() {
        context.withPropertyValues("IGDB_CLIENT_ID=synthetic-id", "IGDB_CLIENT_SECRET=synthetic-secret").run(c -> {
            IgdbCatalogProvider igdb = c.getBean(IgdbCatalogProvider.class);
            CatalogProviders providers = new CatalogProviders(new EntertainmentProperties(
                Map.of(MediaType.GAME, IgdbCatalogProvider.ID)), List.<CatalogProvider>of(igdb));

            assertThat(providers.forType(MediaType.GAME)).containsSame(igdb);
            assertThat(providers.forType(MediaType.MOVIE)).isEmpty();
        });
    }
}
