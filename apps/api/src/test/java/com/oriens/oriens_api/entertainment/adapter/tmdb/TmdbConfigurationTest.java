package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogProviders;
import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import com.oriens.oriens_api.entertainment.application.EntertainmentProperties;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.time.Clock;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/** Task #225: the adapter exists only with a token, and swapping it is a property change. */
class TmdbConfigurationTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withUserConfiguration(TmdbConfiguration.class)
        .withBean(Clock.class, Clock::systemUTC)
        .withBean(CatalogRenewal.class, () -> mock(CatalogRenewal.class))
        .withBean(AnimeSlices.class, () -> mock(AnimeSlices.class))
        .withBean(ScheduledJobMetrics.class, () -> new ScheduledJobMetrics(new SimpleMeterRegistry(), Clock.systemUTC()));

    @Test
    void withoutATokenThereIsNoAdapterAndNoRenewal() {
        context.run(c -> assertThat(c).doesNotHaveBean(TmdbCatalogProvider.class).doesNotHaveBean(TmdbSnapshotRenewal.class));
        context.withPropertyValues("TMDB_API_READ_TOKEN= ")
            .run(c -> assertThat(c).doesNotHaveBean(TmdbCatalogProvider.class));
    }

    @Test
    void withATokenTheAdapterAndTheRenewalExist() {
        context.withPropertyValues("TMDB_API_READ_TOKEN=synthetic-token")
            .run(c -> assertThat(c).hasSingleBean(TmdbCatalogProvider.class).hasSingleBean(TmdbSnapshotRenewal.class));
    }

    @Test
    void aFakeMovieAdapterReplacesTmdbByPropertyWhileSeriesStayOnTmdb() {
        context.withPropertyValues("TMDB_API_READ_TOKEN=synthetic-token").run(c -> {
            TmdbCatalogProvider tmdb = c.getBean(TmdbCatalogProvider.class);
            FakeCatalogProvider fake = new FakeCatalogProvider("fake-movies");
            CatalogProviders providers = new CatalogProviders(new EntertainmentProperties(
                Map.of(MediaType.MOVIE, "fake-movies", MediaType.SERIES, TmdbCatalogProvider.ID)), List.<CatalogProvider>of(tmdb, fake));

            assertThat(providers.forType(MediaType.MOVIE)).containsSame(fake);
            assertThat(providers.forType(MediaType.SERIES)).containsSame(tmdb);
        });
    }
}
