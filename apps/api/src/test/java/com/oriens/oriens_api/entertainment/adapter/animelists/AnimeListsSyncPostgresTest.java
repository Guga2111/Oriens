package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.entertainment.adapter.tmdb.TmdbCatalogProvider;
import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.AnimeSliceSource.Download;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogProviders;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;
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
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Task #226 on PostgreSQL with a synthetic TMDB token and the recorded anime-lists excerpt, never the network: the
 * job writes anime_season_slice, sends the ETag it wrote, keeps the last good list when a run fails, loads an empty
 * table at startup and runs on one instance at a time (ShedLock, D104) with the job metrics.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "TMDB_API_READ_TOKEN=synthetic-tmdb-read-token",
    "file.upload-dir=${java.io.tmpdir}/oriens-anime-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-anime-project"
})
@PostgresTest
class AnimeListsSyncPostgresTest {

    @MockitoBean AnimeSliceSource source;
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired AnimeListsSync job;
    @Autowired AnimeSlices slices;
    @Autowired CatalogProviders providers;
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;
    @Autowired MeterRegistry meters;

    /**
     * The startup load ran against the mock (nothing to load) and released its lock, which ShedLock holds for at least
     * a minute (ShedLock stores UTC times): wait for that release, then expire the lock and empty the table for the test.
     */
    @BeforeEach
    void startFromAnEmptyTable() throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (!startupReleased() && System.nanoTime() < deadline) Thread.sleep(50);
        assertThat(startupReleased()).as("the startup load took and released the job's lock").isTrue();
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        db.update("delete from anime_season_slice");
        db.update("delete from anime_series_movie");
        clearInvocations(source);
    }

    @Test
    void animeComesFromTmdb() {
        assertThat(providers.forType(MediaType.ANIME)).get().isInstanceOf(TmdbCatalogProvider.class);
    }

    @Test
    void aRunWritesTheRecordedSlicesAndTheNextRunSendsTheirETagAndKeepsThemWhenUnchanged() throws IOException {
        String v1 = list("\"written\"");

        job.sync();

        assertThat(db.queryForObject("select count(*) from anime_season_slice", Integer.class)).isEqualTo(7);
        assertThat(slices.find("18886")).as("Frieren T2 (MAL 59978)").contains(new AnimeSeasonSlice("18886", 209867, 1, 28, 2));
        assertThat(slices.find("17196")).as("Jujutsu Kaisen T2 (MAL 51009)").contains(new AnimeSeasonSlice("17196", 95479, 2, 0, 2));
        assertThat(slices.movies(95479)).as("Jujutsu Kaisen 0").containsExactly(810693);
        assertThat(slices.movies(37854)).as("One Piece has movies without slices").containsExactly(19576, 23446);
        assertThat(slices.movies(209867)).isEmpty();
        var bySeries = slices.forSeries(List.of(209867, 95479, 37854));
        assertThat(bySeries).as("One Piece has no slice").containsOnlyKeys(209867, 95479);
        assertThat(bySeries.get(209867)).extracting(AnimeSeasonSlice::sourceKey).containsExactly("17617", "18886");
        assertThat(bySeries.get(95479)).extracting(AnimeSeasonSlice::sourceKey).containsExactly("15275", "18363", "17196");
        Instant written = db.queryForObject("select max(updated_at) from anime_season_slice", Instant.class);

        db.update("update shedlock set lock_until = now() - interval '1 second'");
        job.sync();

        verify(source).fetch(v1);
        assertThat(db.queryForObject("select count(*) from anime_season_slice", Integer.class)).isEqualTo(7);
        assertThat(db.queryForObject("select max(updated_at) from anime_season_slice", Instant.class)).isEqualTo(written);
    }

    @Test
    void aFailingRunKeepsTheLastGoodListAndCountsAFailure() throws IOException {
        String v1 = list("\"last-good\"");
        job.sync();
        double failures = failures();

        when(source.fetch(v1)).thenThrow(new CatalogSourceException("anime-lists status 500"));
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        job.sync();

        assertThat(failures()).isEqualTo(failures + 1);
        assertThat(db.queryForObject("select count(*) from anime_season_slice", Integer.class)).isEqualTo(7);

        // A new list that cannot be written (a repeated key) rolls back as a whole and keeps the ETag of the last good one.
        AnimeSeasonSlice repeated = new AnimeSeasonSlice("17617", 1, 1, 0, 1);
        reset(source);
        when(source.fetch(v1)).thenReturn(Optional.of(new Download("\"broken\"", List.of(repeated, repeated), List.of())));
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        job.sync();

        assertThat(failures()).isEqualTo(failures + 2);
        assertThat(slices.find("17617")).contains(new AnimeSeasonSlice("17617", 209867, 1, 0, 1));
        assertThat(slices.movies(95479)).containsExactly(810693);
        assertThat(db.queryForObject("select count(*) from anime_season_slice", Integer.class)).isEqualTo(7);
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        job.sync();
        verify(source, times(2)).fetch(v1);
    }

    @Test
    void theStartupLoadOnlyRunsOnAnEmptyTable() throws IOException {
        list("\"startup\"");

        job.syncIfEmpty();
        assertThat(slices.isEmpty()).isFalse();
        db.update("update shedlock set lock_until = now() - interval '1 second'");
        job.syncIfEmpty();

        verify(source, times(1)).fetch(any());
        long started = Instant.now().getEpochSecond();
        assertThat(meters.get("oriens.scheduler.last.success").tag("job", AnimeListsSync.JOB).gauge().value())
            .isGreaterThanOrEqualTo(started - 60);
    }

    @Test
    void theStartupLoadFillsTheMoviesOfATableThatOnlyHasSlices() throws IOException {
        list("\"before-v28\"");
        slices.replace(recorded().slices(), List.of());

        job.syncIfEmpty();

        verify(source, times(1)).fetch(any());
        assertThat(slices.movies(95479)).containsExactly(810693);
    }

    @Test
    void aRunningSyncBlocksASecondCallerAndASecondInstance() throws Exception {
        var inside = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var runs = new AtomicInteger();
        when(source.fetch(any())).thenAnswer(call -> {
            runs.incrementAndGet();
            inside.countDown();
            release.await(30, TimeUnit.SECONDS);
            return Optional.empty();
        });
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<?>> callers = List.of(pool.submit(job::sync), pool.submit(job::syncIfEmpty));
            assertThat(inside.await(20, TimeUnit.SECONDS)).isTrue();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
            while (callers.stream().noneMatch(Future::isDone) && System.nanoTime() < deadline) Thread.sleep(50);
            assertThat(callers.stream().filter(Future::isDone).count()).as("the other caller returned without running").isEqualTo(1);

            var otherInstance = new JdbcTemplateLockProvider(JdbcTemplateLockProvider.Configuration.builder()
                .withJdbcTemplate(new JdbcTemplate(dataSource)).usingDbTime().build());
            assertThat(otherInstance.lock(new LockConfiguration(Instant.now(), AnimeListsSync.JOB, Duration.ofMinutes(1), Duration.ZERO))).isEmpty();

            release.countDown();
            for (Future<?> caller : callers) caller.get(20, TimeUnit.SECONDS);
            assertThat(runs.get()).isEqualTo(1);
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    private boolean startupReleased() {
        return Boolean.TRUE.equals(db.queryForObject("select exists (select 1 from shedlock where name = ? and lock_until < timezone('utc', now()) + interval '5 minutes')",
            Boolean.class, AnimeListsSync.JOB));
    }

    /**
     * The recorded list as {@code version}, unchanged once written. The job keeps the ETag of the last list it wrote
     * across the tests of this context, so each test names its own version.
     */
    private String list(String version) throws IOException {
        when(source.fetch(any())).thenReturn(Optional.of(new Download(version, recorded().slices(), recorded().movies())));
        when(source.fetch(version)).thenReturn(Optional.empty());
        return version;
    }

    private double failures() {
        return meters.get("oriens.scheduler.failures").tag("job", AnimeListsSync.JOB).counter().count();
    }

    private static Download recorded() throws IOException {
        return AnimeListsSliceSource.read("recorded", new ClassPathResource("fixtures/anime-lists/anime-list-mini.json").getContentAsByteArray());
    }
}
