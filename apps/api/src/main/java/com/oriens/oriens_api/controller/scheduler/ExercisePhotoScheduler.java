package com.oriens.oriens_api.controller.scheduler;

import com.oriens.oriens_api.health.application.ExercisePhotoFiles;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component @Slf4j
public class ExercisePhotoScheduler {
    private final ExercisePhotoFiles photos;
    private final ScheduledJobMetrics.Job job;

    public ExercisePhotoScheduler(ExercisePhotoFiles photos, ScheduledJobMetrics metrics) {
        this.photos = photos;
        this.job = metrics.job("exercise-photos");
    }

    @Scheduled(cron = "30 */5 * * * *")
    @SchedulerLock(name = "exercise-photos", lockAtLeastFor = "PT1M", lockAtMostFor = "PT4M")
    public void removeUnused() {
        try { job.run(photos::cleanup); }
        catch (Exception e) { log.error("Unused exercise photos are still on disk", e); }
    }
}
