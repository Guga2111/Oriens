package com.oriens.oriens_api.controller.scheduler;

import com.oriens.oriens_api.service.RecurringFinancialService;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component @Slf4j
public class RecurringFinancialScheduler {
    private final RecurringFinancialService recurring;
    private final ScheduledJobMetrics.Job job;

    public RecurringFinancialScheduler(RecurringFinancialService recurring, ScheduledJobMetrics metrics) {
        this.recurring = recurring;
        this.job = metrics.job("financial-recurring-entries");
    }

    @Scheduled(cron="0 * * * * *",zone="America/Recife")
    @SchedulerLock(name = "financial-recurring-entries", lockAtLeastFor = "PT30S", lockAtMostFor = "PT5M")
    public void createRecurringFinancialEntries() {
        try {job.run(()->{int generated=recurring.generate();if(generated>0)log.info("Generated {} registered financial occurrences",generated);});}
        catch(Exception e){log.error("Financial recurrence processing failed; transaction rolled back",e);}
    }
}
