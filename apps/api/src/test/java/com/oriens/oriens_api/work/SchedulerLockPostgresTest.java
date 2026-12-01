package com.oriens.oriens_api.work;

import com.oriens.oriens_api.controller.scheduler.RecurringFinancialScheduler;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.service.RecurringFinancialService;
import net.javacrumbs.shedlock.core.LockConfiguration;
import net.javacrumbs.shedlock.provider.jdbctemplate.JdbcTemplateLockProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import javax.sql.DataSource;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;

/**
 * Task #172 (D104) on PostgreSQL with the Flyway schema: a scheduled job holds its ShedLock row, so a second caller
 * or a second instance cannot run it at the same time, and every job reports duration, last success and failures
 * on the Prometheus endpoint. The real schedules stay on, so the assertions tolerate a cron run in the middle.
 */
@AutoConfigureMetrics
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "JWT_SECRET=synthetic-scheduler-lock-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=${P2_JDBC_URL}", "spring.datasource.username=postgres", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate", "management.server.port=0",
    "file.upload-dir=${java.io.tmpdir}/oriens-lock-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-lock-project"
})
@EnabledIfEnvironmentVariable(named = "P2_JDBC_URL", matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/oriens_(p2|mcp)_proof")
class SchedulerLockPostgresTest {
    private static final String JOB = "financial-recurring-entries";

    @MockitoBean RecurringFinancialService recurring;
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired RecurringFinancialScheduler scheduler;
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;
    @LocalManagementPort int managementPort;

    /** Expires every lock. Rows stay: ShedLock remembers that a row exists and from then on only updates it. */
    @BeforeEach
    void releaseLocks() {
        db.update("update shedlock set lock_until = now() - interval '1 second'");
    }

    @Test
    void aRunningJobBlocksASecondCallerAndASecondInstance() throws Exception {
        var inside = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var runs = new AtomicInteger();
        when(recurring.generate()).thenAnswer(call -> {
            runs.incrementAndGet();
            inside.countDown();
            release.await(30, TimeUnit.SECONDS);
            return 0;
        });
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<?>> callers = List.of(pool.submit(scheduler::createRecurringFinancialEntries),
                pool.submit(scheduler::createRecurringFinancialEntries));
            assertThat(inside.await(20, TimeUnit.SECONDS)).as("one caller entered the job").isTrue();
            // The other caller (or a cron run that came first) finds the lock taken and returns without running.
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
            while (callers.stream().noneMatch(Future::isDone) && System.nanoTime() < deadline) Thread.sleep(50);
            assertThat(callers.stream().filter(Future::isDone).count()).isGreaterThanOrEqualTo(1);
            assertThat(db.queryForObject("select count(*) from shedlock where name = ? and lock_until > now()", Integer.class, JOB))
                .isEqualTo(1);

            // A second instance: its own lock provider on the same database cannot take the lock either.
            var otherInstance = new JdbcTemplateLockProvider(JdbcTemplateLockProvider.Configuration.builder()
                .withJdbcTemplate(new JdbcTemplate(dataSource)).usingDbTime().build());
            assertThat(otherInstance.lock(new LockConfiguration(Instant.now(), JOB, Duration.ofMinutes(1), Duration.ZERO))).isEmpty();

            release.countDown();
            for (Future<?> caller : callers) caller.get(20, TimeUnit.SECONDS);
            assertThat(runs.get()).as("the job body ran once for all contenders").isEqualTo(1);
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void prometheusExposesDurationLastSuccessAndFailuresPerJob() throws Exception {
        String before = scrape();
        for (String job : List.of(JOB, "notification-upcoming-reminders", "notification-overdue-reminders")) {
            assertThat(before).contains("oriens_scheduler_failures_total{application=\"oriens-api\",job=\"" + job + "\"}")
                .contains("oriens_scheduler_last_success_seconds{application=\"oriens-api\",job=\"" + job + "\"}")
                .contains("oriens_scheduler_duration_seconds_count{application=\"oriens-api\",job=\"" + job + "\",outcome=\"success\"}");
        }

        when(recurring.generate()).thenThrow(new IllegalStateException("simulated failure"));
        runOnce();
        String failed = scrape();
        assertThat(value(failed, "oriens_scheduler_failures_total", "")).isEqualTo(value(before, "oriens_scheduler_failures_total", "") + 1);
        assertThat(value(failed, "oriens_scheduler_duration_seconds_count", ",outcome=\"failure\""))
            .isEqualTo(value(before, "oriens_scheduler_duration_seconds_count", ",outcome=\"failure\"") + 1);

        doReturn(0).when(recurring).generate();
        long started = Instant.now().getEpochSecond();
        runOnce();
        String succeeded = scrape();
        assertThat(value(succeeded, "oriens_scheduler_last_success_seconds", "")).isGreaterThanOrEqualTo(started);
        assertThat(value(succeeded, "oriens_scheduler_failures_total", "")).isEqualTo(value(failed, "oriens_scheduler_failures_total", ""));
    }

    /** Expires the job's lock (a cron run may hold it for lockAtLeastFor) and runs it once through the proxy. */
    private void runOnce() {
        db.update("update shedlock set lock_until = now() - interval '1 second' where name = ?", JOB);
        scheduler.createRecurringFinancialEntries();
    }

    private String scrape() throws Exception {
        var response = HttpClient.newHttpClient().send(HttpRequest.newBuilder(
            URI.create("http://localhost:" + managementPort + "/actuator/prometheus")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        return response.body();
    }

    private static double value(String metrics, String name, String extraTags) {
        Matcher m = Pattern.compile("(?m)^" + Pattern.quote(name + "{application=\"oriens-api\",job=\"" + JOB + "\"" + extraTags + "}")
            + " (\\S+)$").matcher(metrics);
        assertThat(m.find()).as(name + " for " + JOB).isTrue();
        return Double.parseDouble(m.group(1));
    }
}
