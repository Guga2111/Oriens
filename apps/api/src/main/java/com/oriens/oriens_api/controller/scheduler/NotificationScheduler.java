package com.oriens.oriens_api.controller.scheduler;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.repository.TaskRepository;
import com.oriens.oriens_api.service.TaskReminderService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.*;

@Component
public class NotificationScheduler {
    private final TaskRepository taskRepository;
    private final TaskReminderService reminders;
    private final Clock clock;
    private final ScheduledJobMetrics.Job upcoming, overdue;

    public NotificationScheduler(TaskRepository taskRepository, TaskReminderService reminders, Clock clock, ScheduledJobMetrics metrics) {
        this.taskRepository = taskRepository;
        this.reminders = reminders;
        this.clock = clock;
        this.upcoming = metrics.job("notification-upcoming-reminders");
        this.overdue = metrics.job("notification-overdue-reminders");
    }

    // Held at least 4 of the 5 minutes, so instances on offset schedules still run it once per period.
    @Scheduled(fixedRate = 300000)
    @SchedulerLock(name = "notification-upcoming-reminders", lockAtLeastFor = "PT4M", lockAtMostFor = "PT4M")
    public void createUpComingTaskReminders() {
        upcoming.run(() -> {
            LocalDateTime now = LocalDateTime.now(clock.withZone(ProductClockConfiguration.ZONE));
            for (Long id : taskRepository.findReminderCandidates(now.toLocalDate(), now.plusMinutes(15).toLocalDate()))
                reminders.emit(id, false);
        });
    }
    // Cron fires by each instance's clock; 15 minutes absorbs clock skew between instances.
    @Scheduled(cron = "0 0 8 * * ?", zone = "America/Recife")
    @SchedulerLock(name = "notification-overdue-reminders", lockAtLeastFor = "PT15M", lockAtMostFor = "PT30M")
    public void createOverdueTaskReminders() {
        overdue.run(() -> {
            for (Long id : taskRepository.findOverdueCandidates(LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE))))
                reminders.emit(id, true);
        });
    }
}
