package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Weekly refresh of the anime-lists slices (anime-lists publishes weekly), one instance at a time (ShedLock, D104),
 * with the job metrics. The ETag of the last list written is kept in memory, so an unchanged list (304) writes
 * nothing; after a restart the first run reads the whole list again. A failing run keeps the last good list.
 */
class AnimeListsSync {
    private static final Logger log = LoggerFactory.getLogger(AnimeListsSync.class);
    static final String JOB = "entertainment-anime-lists";

    private final AnimeSliceSource source;
    private final AnimeSlices slices;
    private final ScheduledJobMetrics.Job job;
    private volatile String version;

    AnimeListsSync(AnimeSliceSource source, AnimeSlices slices, ScheduledJobMetrics metrics) {
        this.source = source;
        this.slices = slices;
        this.job = metrics.job(JOB);
    }

    @Scheduled(cron = "0 0 5 * * TUE", zone = "America/Recife")
    @SchedulerLock(name = JOB, lockAtLeastFor = "PT1M", lockAtMostFor = "PT30M")
    public void sync() {
        run();
    }

    /** At startup: loads the list only when a part of it is missing, under the same lock as the weekly run. */
    @SchedulerLock(name = JOB, lockAtLeastFor = "PT1M", lockAtMostFor = "PT30M")
    public void syncIfEmpty() {
        if (slices.isEmpty()) run();
    }

    private void run() {
        try {
            job.run(() -> source.fetch(version).ifPresentOrElse(download -> {
                slices.replace(download.slices(), download.movies());
                version = download.version();
                log.info("anime-lists replaced slices={} movies={}", download.slices().size(), download.movies().size());
            }, () -> log.info("anime-lists unchanged")));
        } catch (RuntimeException e) {
            log.error("anime-lists sync failed failure={} message={}", e.getClass().getSimpleName(), e.getMessage());
        }
    }
}
