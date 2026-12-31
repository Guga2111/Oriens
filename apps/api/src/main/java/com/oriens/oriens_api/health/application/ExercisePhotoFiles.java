package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.ExercisePhoto;
import com.oriens.oriens_api.service.ImageUploads;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * The photo files of the custom exercises, each named by the id of its photo in a directory that is never served
 * directly. Every file is on record in {@code health_exercise_photo} before it exists, and only files on record are ever
 * removed: with the wrong or an older database over the same disk, a photo it does not know stays.
 */
@Component
@Slf4j
public class ExercisePhotoFiles {
    /** A photo this new may belong to an upload that has not finished. */
    private static final Duration IN_PROGRESS = Duration.ofMinutes(10);

    private final JdbcTemplate db;
    private final Clock clock;
    private final Path directory;

    public ExercisePhotoFiles(JdbcTemplate db, Clock clock, @Value("${file.upload-exercise-dir}") String directory) {
        this.db = db;
        this.clock = clock;
        this.directory = Path.of(directory).toAbsolutePath().normalize();
    }

    /** Validates a photo and puts it on record. The caller must commit this before it calls {@link #write}. */
    ExercisePhoto register(MultipartFile file) {
        try {
            ExercisePhoto photo = new ExercisePhoto(UUID.randomUUID(), ImageUploads.photoType(file, "file"));
            Files.createDirectories(directory);
            db.update("insert into health_exercise_photo (id, created_at) values (?, ?)", photo.id(), Timestamp.from(clock.instant()));
            return photo;
        } catch (IOException e) {
            throw unavailable(e);
        }
    }

    /** Whatever happens to the caller's transaction, a file that no exercise uses goes in the cleanup. */
    void write(ExercisePhoto photo, MultipartFile file) {
        try (InputStream content = file.getInputStream()) {
            Files.copy(content, path(photo.id()));
        } catch (IOException e) {
            throw unavailable(e);
        }
    }

    /** Removes the files once the caller's transaction commits. Null entries are positions without a photo. */
    void deleteAfterCommit(ExercisePhoto... photos) {
        List<UUID> gone = Stream.of(photos).filter(Objects::nonNull).map(ExercisePhoto::id).toList();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { gone.forEach(ExercisePhotoFiles.this::delete); }
        });
    }

    Optional<FileSystemResource> read(UUID photo) {
        return Optional.of(path(photo)).filter(file -> Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)).map(FileSystemResource::new);
    }

    /**
     * Removes the photos on record that no exercise uses, the file first and then its row. Fails when a file stays, so the
     * job reports it; the row stays too, for the next run.
     */
    public void cleanup() {
        List<UUID> unused = db.queryForList("""
            select p.id from health_exercise_photo p where p.created_at < ?
                and not exists (select 1 from health_custom_exercise e where e.start_photo_id = p.id)
                and not exists (select 1 from health_custom_exercise e where e.end_photo_id = p.id)
            """, UUID.class, Timestamp.from(clock.instant().minus(IN_PROGRESS)));
        int failed = 0;
        for (UUID photo : unused) {
            if (delete(photo)) db.update("delete from health_exercise_photo where id = ?", photo);
            else failed++;
        }
        if (failed > 0) throw new IllegalStateException(failed + " unused exercise photos are still on disk");
    }

    /** Whether the file is gone. Without the directory nothing is known: the volume may be missing. */
    private boolean delete(UUID photo) {
        try {
            if (!Files.isDirectory(directory)) throw new IOException("The directory is missing");
            Files.deleteIfExists(path(photo));
            return true;
        } catch (IOException | RuntimeException e) {
            log.warn("Could not remove the exercise photo {}: {}", photo, e.getClass().getName());
            return false;
        }
    }

    private static WorkDomainException unavailable(IOException e) {
        log.warn("Could not store an exercise photo: {}", e.getClass().getName());
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", "file", "Não foi possível guardar a foto. Tente novamente.");
    }

    private Path path(UUID photo) { return directory.resolve(photo.toString()); }
}
