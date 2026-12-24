package com.oriens.oriens_api.controller.scheduler;

import com.oriens.oriens_api.service.PictureDeletions;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component @Slf4j
public class PictureDeletionScheduler {
    private final PictureDeletions pictures;
    private final ScheduledJobMetrics.Job job;

    public PictureDeletionScheduler(PictureDeletions pictures, ScheduledJobMetrics metrics) {
        this.pictures = pictures;
        this.job = metrics.job("picture-deletions");
    }

    @Scheduled(cron = "0 */5 * * * *")
    @SchedulerLock(name = "picture-deletions", lockAtLeastFor = "PT1M", lockAtMostFor = "PT4M")
    public void removePending() {
        try { job.run(pictures::retry); }
        catch (Exception e) { log.error("Pictures of deleted accounts are still pending", e); }
    }
}
