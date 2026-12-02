package com.oriens.oriens_api.controller.scheduler;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;
import java.time.Clock;
import java.util.concurrent.atomic.AtomicLong;

/**
 * D104 metrics for scheduled jobs, tagged by job: duration (oriens_scheduler_duration_seconds, by outcome), last
 * successful run (oriens_scheduler_last_success_seconds, epoch seconds, 0 before the first one) and failures
 * (oriens_scheduler_failures_total). Meters are registered up front so alerts see a job before it first runs.
 */
@Component
public class ScheduledJobMetrics {
    private final MeterRegistry registry;
    private final Clock clock;

    public ScheduledJobMetrics(MeterRegistry registry, Clock clock) {
        this.registry = registry;
        this.clock = clock;
    }

    public Job job(String name) {
        return new Job(name);
    }

    public final class Job {
        private final Timer succeeded, failed;
        private final Counter failures;
        private final AtomicLong lastSuccess = new AtomicLong();

        private Job(String name) {
            succeeded = timer(name, "success");
            failed = timer(name, "failure");
            failures = Counter.builder("oriens.scheduler.failures").description("Failed runs of a scheduled job")
                .tag("job", name).register(registry);
            Gauge.builder("oriens.scheduler.last.success", lastSuccess, AtomicLong::get).baseUnit("seconds")
                .description("Epoch second of the last successful run").tag("job", name).register(registry);
        }

        /** Runs the job body, recording its duration and outcome. A failure is counted and rethrown. */
        public void run(Runnable body) {
            long start = System.nanoTime();
            try {
                body.run();
                succeeded.record(System.nanoTime() - start, java.util.concurrent.TimeUnit.NANOSECONDS);
                lastSuccess.set(clock.instant().getEpochSecond());
            } catch (RuntimeException e) {
                failed.record(System.nanoTime() - start, java.util.concurrent.TimeUnit.NANOSECONDS);
                failures.increment();
                throw e;
            }
        }

        private Timer timer(String name, String outcome) {
            return Timer.builder("oriens.scheduler.duration").description("Duration of a scheduled job run")
                .tag("job", name).tag("outcome", outcome).register(registry);
        }
    }
}
