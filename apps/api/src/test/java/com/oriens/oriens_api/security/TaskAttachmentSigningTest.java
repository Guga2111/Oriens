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

/** Oriens #196 (PR6): attachment links are signed and verified only with ORIENS_ATTACHMENT_SIGNING_SECRET. */
class TaskAttachmentSigningTest {
    private static final String SIGNING_SECRET = "synthetic-attachment-signing-test-only-0123456789-abcdefghijklmnopqrstuvwxyz";
    /** The key links were signed with before PR2; it no longer verifies anything, even when still in the environment. */
    private static final String OLD_JWT_SECRET = "synthetic-legacy-jwt-test-only-0123456789-abcdefghijklmnopqrstuvwxyz";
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
    void missingBlankOrShortSigningSecretPreventsStartup(@TempDir Path dir) {
        ApplicationContextRunner runner = context(dir);
        // Missing, even with the old JWT_SECRET still present
        runner.run(c -> assertThat(c).hasFailed());
        runner.withPropertyValues("JWT_SECRET=" + OLD_JWT_SECRET).run(c -> assertThat(c).hasFailed());
        // Empty
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=").run(c -> assertThat(c).hasFailed());
        // Whitespace-only even with >= 32 bytes
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + " ".repeat(40)).run(c -> assertThat(c).hasFailed());
        // 31 bytes (below 32-byte minimum)
        runner.withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + "a".repeat(31)).run(c -> assertThat(c).hasFailed());
    }

    @Test
    void signingSecretOfAtLeast32BytesStartsWithoutJwtSecret(@TempDir Path dir) {
        context(dir).withPropertyValues("ORIENS_ATTACHMENT_SIGNING_SECRET=" + "k".repeat(32))
            .run(c -> assertThat(c).hasNotFailed());
    }

    @Test
    void signsAndVerifiesOnlyWithTheSigningSecret(@TempDir Path dir) throws Exception {
        TaskRepository tasks = mock(TaskRepository.class);
        TaskAttachmentRepository attachments = mock(TaskAttachmentRepository.class);
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);

        Long owner = 7L;
        Long taskId = 42L;
        UUID id = UUID.randomUUID();
        Files.write(dir.resolve(id.toString()), new byte[] {1, 2, 3});

        TaskAttachment item = new TaskAttachment(id, taskId, owner, "image", 3L, NOW);
        item.completeUpload("image/png", 3L);
        when(tasks.findByIdAndUserId(taskId, owner)).thenReturn(Optional.of(new Task()));
        when(attachments.findByIdAndTaskIdAndUserId(id, taskId, owner)).thenReturn(Optional.of(item));

        TaskAttachmentService service = new TaskAttachmentService(tasks, mock(TaskLabelService.class), attachments,
            mock(PlatformTransactionManager.class), clock, dir.toString(), SIGNING_SECRET);

        TaskAttachmentService.DownloadLink link = service.issue(owner, taskId, id, false);
        long expires = link.expiresAt().getEpochSecond();
        String issuedSignature = queryParam(link.url(), "signature");
        assertThat(issuedSignature).isEqualTo(hmac(SIGNING_SECRET, owner, taskId, id, expires));
        assertThat(service.download(owner, taskId, id, expires, issuedSignature).contentType()).isEqualTo("image/png");

        // A link signed with the old JWT_SECRET is refused like any other key: reopening the attachment issues a new one.
        assertThatThrownBy(() -> service.download(owner, taskId, id, expires, hmac(OLD_JWT_SECRET, owner, taskId, id, expires)))
            .isInstanceOf(WorkDomainException.class);
        // Tampered payload and expired timestamp are rejected
        assertThatThrownBy(() -> service.download(owner + 1, taskId, id, expires, issuedSignature))
            .isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> service.download(owner, taskId, id, NOW.getEpochSecond(),
                hmac(SIGNING_SECRET, owner, taskId, id, NOW.getEpochSecond())))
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
