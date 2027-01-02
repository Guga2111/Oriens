package com.oriens.oriens_api.controller.scheduler;

import com.oriens.oriens_api.health.application.MealPhotoFiles;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component @Slf4j
public class MealPhotoScheduler {
    private final MealPhotoFiles photos;
    private final ScheduledJobMetrics.Job job;

    public MealPhotoScheduler(MealPhotoFiles photos, ScheduledJobMetrics metrics) {
        this.photos = photos;
        this.job = metrics.job("meal-photos");
    }

    @Scheduled(cron = "45 */5 * * * *")
    @SchedulerLock(name = "meal-photos", lockAtLeastFor = "PT1M", lockAtMostFor = "PT4M")
    public void removeUnused() {
        try { job.run(photos::cleanup); }
        catch (Exception e) { log.error("Unused meal photos are still on disk", e); }
    }
}
