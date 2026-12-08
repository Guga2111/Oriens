package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.CatalogProviders;
import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import io.micrometer.core.instrument.MeterRegistry;
import net.javacrumbs.shedlock.core.LockConfiguration;
import net.javacrumbs.shedlock.provider.jdbctemplate.JdbcTemplateLockProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Task #225 on PostgreSQL with a synthetic token, so the TMDB beans exist without any network call: the weekly
 * renewal asks for TMDB snapshots older than 150 days, runs on one instance at a time and reports the D104 metrics.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "TMDB_API_READ_TOKEN=synthetic-tmdb-read-token",
    "file.upload-dir=${java.io.tmpdir}/oriens-tmdb-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-tmdb-project"
})
@PostgresTest
class TmdbSnapshotRenewalPostgresTest {
    @MockitoBean CatalogRenewal renewal;
    /** The token also enables the anime-lists job: no download at startup. */
    @MockitoBean AnimeSliceSource animeSlices;
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired TmdbSnapshotRenewal job;
    @Autowired CatalogProviders providers;
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;
    @Autowired MeterRegistry meters;

    @BeforeEach
    void releaseLocks() {
        db.update("update shedlock set lock_until = now() - interval '1 second'");
    }

    @Test
    void moviesAndSeriesComeFromTmdbByDefault() {
        assertThat(providers.forType(MediaType.MOVIE)).get().isInstanceOf(TmdbCatalogProvider.class);
        assertThat(providers.forType(MediaType.SERIES)).get().isInstanceOf(TmdbCatalogProvider.class);
    }

    @Test
    void aRunningRenewalBlocksASecondCallerAndASecondInstance() throws Exception {
        var inside = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var runs = new AtomicInteger();
        var cutoffs = new CopyOnWriteArrayList<Instant>();
        when(renewal.renew(eq(TmdbCatalogProvider.ID), any(), eq(TmdbSnapshotRenewal.MAX_PER_RUN))).thenAnswer(call -> {
            runs.incrementAndGet();
            cutoffs.add(call.getArgument(1));
            inside.countDown();
            release.await(30, TimeUnit.SECONDS);
            return new CatalogRenewal.Outcome(1, 0, 0);
        });
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Instant before = Instant.now();
            List<Future<?>> callers = List.of(pool.submit(job::renew), pool.submit(job::renew));
            assertThat(inside.await(20, TimeUnit.SECONDS)).isTrue();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
            while (callers.stream().noneMatch(Future::isDone) && System.nanoTime() < deadline) Thread.sleep(50);
            assertThat(callers.stream().filter(Future::isDone).count()).as("the second caller returned without running").isEqualTo(1);

            var otherInstance = new JdbcTemplateLockProvider(JdbcTemplateLockProvider.Configuration.builder()
                .withJdbcTemplate(new JdbcTemplate(dataSource)).usingDbTime().build());
            assertThat(otherInstance.lock(new LockConfiguration(Instant.now(), TmdbSnapshotRenewal.JOB, Duration.ofMinutes(1), Duration.ZERO))).isEmpty();

            release.countDown();
            for (Future<?> caller : callers) caller.get(20, TimeUnit.SECONDS);
            assertThat(runs.get()).isEqualTo(1);
            assertThat(cutoffs.getFirst()).isBetween(before.minus(Duration.ofDays(150)), Instant.now().minus(Duration.ofDays(150)));
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void aRunThatLeavesItemsStaleCountsAsAFailure() {
        double failures = meters.get("oriens.scheduler.failures").tag("job", TmdbSnapshotRenewal.JOB).counter().count();
        when(renewal.renew(any(), any(), anyInt())).thenReturn(new CatalogRenewal.Outcome(3, 1, 2));

        job.renew();

        assertThat(meters.get("oriens.scheduler.failures").tag("job", TmdbSnapshotRenewal.JOB).counter().count()).isEqualTo(failures + 1);

        when(renewal.renew(any(), any(), anyInt())).thenReturn(new CatalogRenewal.Outcome(3, 1, 0));
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        long started = Instant.now().getEpochSecond();
        job.renew();

        assertThat(meters.get("oriens.scheduler.last.success").tag("job", TmdbSnapshotRenewal.JOB).gauge().value()).isGreaterThanOrEqualTo(started);
        assertThat(meters.get("oriens.scheduler.failures").tag("job", TmdbSnapshotRenewal.JOB).counter().count()).isEqualTo(failures + 1);
    }
}
