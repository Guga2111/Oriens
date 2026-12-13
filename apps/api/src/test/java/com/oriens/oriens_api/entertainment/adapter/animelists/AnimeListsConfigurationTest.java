package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.time.Clock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/** Task #226: the slices cut TMDB series, so the source and its job exist only with the TMDB token. */
class AnimeListsConfigurationTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withUserConfiguration(AnimeListsConfiguration.class)
        .withBean(AnimeSlices.class, () -> mock(AnimeSlices.class))
        .withBean(ScheduledJobMetrics.class, () -> new ScheduledJobMetrics(new SimpleMeterRegistry(), Clock.systemUTC()));

    @Test
    void withoutTheTmdbTokenThereIsNoSourceAndNoJob() {
        context.run(c -> assertThat(c).doesNotHaveBean(AnimeListsSliceSource.class).doesNotHaveBean(AnimeListsSync.class));
        context.withPropertyValues("TMDB_API_READ_TOKEN= ").run(c -> assertThat(c).doesNotHaveBean(AnimeListsSync.class));
    }

    @Test
    void withTheTmdbTokenTheSourceAndTheJobExist() {
        context.withPropertyValues("TMDB_API_READ_TOKEN=synthetic-token")
            .run(c -> assertThat(c).hasSingleBean(AnimeListsSliceSource.class).hasSingleBean(AnimeListsSync.class));
    }
}
