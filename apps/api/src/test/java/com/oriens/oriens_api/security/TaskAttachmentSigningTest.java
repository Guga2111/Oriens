package com.oriens.oriens_api.security;

import com.oriens.oriens_api.entity.Task;
import com.oriens.oriens_api.entity.TaskAttachment;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.TaskAttachmentRepository;
import com.oriens.oriens_api.repository.TaskRepository;
import com.oriens.oriens_api.service.TaskAttachmentService;
import com.oriens.oriens_api.service.TaskLabelService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.context.PropertyPlaceholderAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.transaction.PlatformTransactionManager;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Oriens #196 (PR2): attachment signing fails closed and accepts JWT_SECRET only as a verification fallback. */
class TaskAttachmentSigningTest {
    private static final String SIGNING_SECRET = "synthetic-attachment-signing-test-only-0123456789-abcdefghijklmnopqrstuvwxyz";
    private static final String LEGACY_JWT_SECRET = "synthetic-legacy-jwt-test-only-0123456789-abcdefghijklmnopqrstuvwxyz";
    private static final Instant NOW = Instant.parse("2026-12-03T12:00:00Z");

    private ApplicationContextRunner context(Path dir) {
        return new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(PropertyPlaceholderAutoConfiguration.class))
            .withBean(TaskRepository.class, () -> mock(TaskRepository.class))
            .withBean(TaskLabelService.class, () -> mock(TaskLabelService.class))
            .withBean(TaskAttachmentRepository.class, () -> mock(TaskAttachmentRepository.class))
            .withBean(PlatformTransactionManager.class, () -> mock(PlatformTransactionManager.class))
            .withBean(Clock.class, () -> Clock.fixed(NOW, ZoneOffset.UTC))
            .withUserConfiguration(TaskAttachmentService.class)
            .withPropertyValues("file.upload-task-dir=" + dir.toAbsolutePath())
            .withInitializer(c -> {
                c.getEnvironment().getPropertySources().remove("systemEnvironment");
                c.getEnvironment().getPropertySources().remove("systemProperties");
            });
    }

    @Test
    void missingBlankShortOrEqualToJwtSecretPreventsStartup(@TempDir Path dir) {
        ApplicationContextRunner runner = context(dir);
        // Missing
        runner.withPropertyValues("JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasFailed());
        // Empty
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=", "JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasFailed());
        // Whitespace-only even with >= 32 bytes
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + " ".repeat(40), "JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasFailed());
        // 31 bytes (below 32-byte minimum)
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + "a".repeat(31), "JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasFailed());
        // Equal to JWT_SECRET
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + LEGACY_JWT_SECRET, "JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasFailed());
    }

    @Test
    void distinctSecretOfAtLeast32BytesStartsWithOrWithoutLegacyJwtSecret(@TempDir Path dir) {
        ApplicationContextRunner runner = context(dir);
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + "k".repeat(32), "JWT_SECRET=" + LEGACY_JWT_SECRET)
            .run(c -> assertThat(c).hasNotFailed());
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + SIGNING_SECRET)
            .run(c -> assertThat(c).hasNotFailed());
    }

    @Test
    void issuesWithDedicatedKeyAndVerifiesBothDedicatedAndLegacyJwtSignatures(@TempDir Path dir) throws Exception {
        TaskRepository tasks = mock(TaskRepository.class);
        TaskLabelService labels = mock(TaskLabelService.class);
        TaskAttachmentRepository attachments = mock(TaskAttachmentRepository.class);
        PlatformTransactionManager tx = mock(PlatformTransactionManager.class);
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);

        Long owner = 7L;
        Long taskId = 42L;
        UUID id = UUID.randomUUID();
        Files.write(dir.resolve(id.toString()), new byte[] {1, 2, 3});

        TaskAttachment item = new TaskAttachment(id, taskId, owner, "image", 3L, NOW);
        item.completeUpload("image/png", 3L);
        when(tasks.findByIdAndUserId(taskId, owner)).thenReturn(Optional.of(new Task()));
        when(attachments.findByIdAndTaskIdAndUserId(id, taskId, owner)).thenReturn(Optional.of(item));

        TaskAttachmentService service = new TaskAttachmentService(
            tasks, labels, attachments, tx, clock, dir.toString(), SIGNING_SECRET, LEGACY_JWT_SECRET);

        TaskAttachmentService.DownloadLink link = service.issue(owner, taskId, id, false);
        long expires = link.expiresAt().getEpochSecond();
        String issuedSignature = queryParam(link.url(), "signature");

        String expectedCurrent = hmac(SIGNING_SECRET, owner, taskId, id, expires);
        String expectedLegacy = hmac(LEGACY_JWT_SECRET, owner, taskId, id, expires);
        String unknownSignature = hmac("synthetic-unknown-key-0123456789-abcdefghijklmnopqrstuvwxyz", owner, taskId, id, expires);

        assertThat(issuedSignature).isEqualTo(expectedCurrent);
        assertThat(issuedSignature).isNotEqualTo(expectedLegacy);

        // Current key verifies
        assertThat(service.download(owner, taskId, id, expires, issuedSignature).contentType()).isEqualTo("image/png");
        // Legacy JWT_SECRET fallback verifies existing links during transition window
        assertThat(service.download(owner, taskId, id, expires, expectedLegacy).contentType()).isEqualTo("image/png");
        // Unknown key, tampered payload and expired timestamp are rejected
        assertThatThrownBy(() -> service.download(owner, taskId, id, expires, unknownSignature))
            .isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> service.download(owner + 1, taskId, id, expires, issuedSignature))
            .isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> service.download(owner, taskId, id, NOW.getEpochSecond(),
                hmac(SIGNING_SECRET, owner, taskId, id, NOW.getEpochSecond())))
            .isInstanceOf(WorkDomainException.class);

        // Without legacy JWT_SECRET configured, only the dedicated signing key verifies
        TaskAttachmentService withoutLegacy = new TaskAttachmentService(
            tasks, labels, attachments, tx, clock, dir.toString(), SIGNING_SECRET, "");
        assertThat(withoutLegacy.download(owner, taskId, id, expires, issuedSignature).contentType()).isEqualTo("image/png");
        assertThatThrownBy(() -> withoutLegacy.download(owner, taskId, id, expires, expectedLegacy))
            .isInstanceOf(WorkDomainException.class);
    }

    private static String hmac(String secret, Long owner, Long taskId, UUID id, long expires) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String payload = "oriens:task-attachment:v1:" + owner + ":" + taskId + ":" + id + ":" + expires;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }

    private static String queryParam(String url, String name) {
        String query = URI.create("http://localhost" + url).getRawQuery();
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(name)) return pair.substring(eq + 1);
        }
        throw new AssertionError("Missing query param " + name + " in " + url);
    }
}
