package com.oriens.oriens_api.configuration;

import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The application as production starts it: prod profile and only the main configuration files, without the
 * config/application.properties of the tests. The scheduled jobs therefore run in this context.
 */
@ActiveProfiles("prod")
@PostgresTest
@SpringBootTest(properties = {
    "spring.config.location=classpath:/",
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "TMDB_API_READ_TOKEN=synthetic-tmdb-read-token",
    "file.upload-dir=${java.io.tmpdir}/oriens-contract-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-contract-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-contract-tasks",
    "file.upload-exercise-dir=${java.io.tmpdir}/oriens-contract-exercises",
    "file.upload-meal-dir=${java.io.tmpdir}/oriens-contract-meals"
})
@AutoConfigureMockMvc(addFilters = false)
class ProductionDefaultsTest {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    /** The TMDB token enables its two jobs: neither may reach the network. */
    @MockitoBean AnimeSliceSource animeSlices;
    @MockitoBean CatalogRenewal renewal;
    @Autowired MockMvc mvc;

    /** The production profile never serves the OpenAPI contract, even to a request that skips authentication. */
    @Test
    void productionDoesNotServeTheContract() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
    }

    /** Oriens #213: without oriens.scheduling.enabled every job is on. SchedulerLockPostgresTest covers false. */
    @Test
    void everyScheduledJobIsRegisteredByDefault(@Autowired ScheduledTaskHolder scheduling) {
        assertThat(scheduling.getScheduledTasks()).extracting(task -> task.toString().replaceFirst("^com\\.oriens\\.oriens_api\\.", ""))
            .containsExactlyInAnyOrder(
                "auth.WebSessions.cleanUp",
                "controller.scheduler.ExercisePhotoScheduler.removeUnused",
                "controller.scheduler.MealPhotoScheduler.removeUnused",
                "controller.scheduler.NotificationScheduler.createUpComingTaskReminders",
                "controller.scheduler.NotificationScheduler.createOverdueTaskReminders",
                "controller.scheduler.PictureDeletionScheduler.removePending",
                "controller.scheduler.RecurringFinancialScheduler.createRecurringFinancialEntries",
                "entertainment.adapter.animelists.AnimeListsSync.sync",
                "entertainment.adapter.tmdb.TmdbSnapshotRenewal.renew",
                "mcp.McpMaintenance.cleanup",
                "service.TaskAttachmentService.cleanup",
                "service.WorkCreationService.cleanExpiredBodies");
    }
}
