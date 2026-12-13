package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;

import java.time.Clock;
import java.time.Duration;

/**
 * Weekly renewal of the TMDB snapshots older than 150 days, so no cached TMDB data outlives the 6-month limit of the
 * terms. One instance at a time (ShedLock, D104), with the job metrics; a run that leaves items stale because the
 * source failed counts as failed, while an item TMDB no longer knows is only reported.
 */
class TmdbSnapshotRenewal {
    private static final Logger log = LoggerFactory.getLogger(TmdbSnapshotRenewal.class);
    static final String JOB = "entertainment-tmdb-renewal";
    static final Duration MAX_AGE = Duration.ofDays(150);
    static final int MAX_PER_RUN = 2_000;

    private final CatalogRenewal renewal;
    private final ScheduledJobMetrics.Job job;
    private final Clock clock;

    TmdbSnapshotRenewal(CatalogRenewal renewal, ScheduledJobMetrics metrics, Clock clock) {
        this.renewal = renewal;
        this.job = metrics.job(JOB);
        this.clock = clock;
    }

    @Scheduled(cron = "0 30 4 * * MON", zone = "America/Recife")
    @SchedulerLock(name = JOB, lockAtLeastFor = "PT1M", lockAtMostFor = "PT3H")
    public void renew() {
        try {
            job.run(() -> {
                CatalogRenewal.Outcome outcome = renewal.renew(TmdbCatalogProvider.ID, clock.instant().minus(MAX_AGE), MAX_PER_RUN);
                log.info("TMDB snapshot renewal renewed={} missing={} failed={}", outcome.renewed(), outcome.missing(), outcome.failed());
                if (outcome.failed() > 0) throw new CatalogSourceException("TMDB snapshot renewal left " + outcome.failed() + " items stale");
            });
        } catch (RuntimeException e) {
            log.error("TMDB snapshot renewal failed failure={} message={}", e.getClass().getSimpleName(), e.getMessage());
        }
    }
}
