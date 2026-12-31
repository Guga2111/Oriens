package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.PrivatePhoto;
import com.oriens.oriens_api.service.ImageUploads;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.core.JdbcTemplate;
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
 * The private photo files of one part of Health, each named by the id of its photo in a directory that is never served
 * directly. Every file is on record in a table before it exists, and only files on record are ever removed: with the
 * wrong or an older database over the same disk, a photo it does not know stays.
 */
@Slf4j
public abstract class PrivatePhotoFiles {
    /** A photo this new may belong to an upload that has not finished. */
    private static final Duration IN_PROGRESS = Duration.ofMinutes(10);

    /** A column that names the photo a row shows. A photo is in use while some row of some of them names it. */
    record Use(String table, String column) {}

    private final JdbcTemplate db;
    private final Clock clock;
    private final Path directory;
    private final String records;
    /** SQL that holds when a row names the photo {@code p.id}, one per use. The names in it are constants of the code. */
    private final List<String> uses;

    PrivatePhotoFiles(JdbcTemplate db, Clock clock, String directory, String records, List<Use> uses) {
        this.db = db;
        this.clock = clock;
        this.directory = Path.of(directory).toAbsolutePath().normalize();
        this.records = records;
        this.uses = uses.stream().map(use -> "exists (select 1 from " + use.table() + " u where u." + use.column() + " = p.id)").toList();
    }

    /** Validates a photo and puts it on record. The caller must commit this before it calls {@link #write}. */
    PrivatePhoto register(MultipartFile file) {
        try {
            PrivatePhoto photo = new PrivatePhoto(UUID.randomUUID(), ImageUploads.photoType(file, "file"));
            Files.createDirectories(directory);
            db.update("insert into " + records + " (id, created_at) values (?, ?)", photo.id(), Timestamp.from(clock.instant()));
            return photo;
        } catch (IOException e) {
            throw unavailable(e);
        }
    }

    /** Whatever happens to the caller's transaction, a file that no row uses goes in the cleanup. */
    void write(PrivatePhoto photo, MultipartFile file) {
        try (InputStream content = file.getInputStream()) {
            Files.copy(content, path(photo.id()));
        } catch (IOException e) {
            throw unavailable(e);
        }
    }

    /** Removes the files once the caller's transaction commits. Null entries are positions without a photo. */
    void deleteAfterCommit(PrivatePhoto... photos) {
        List<UUID> gone = Stream.of(photos).filter(Objects::nonNull).map(PrivatePhoto::id).toList();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { gone.forEach(PrivatePhotoFiles.this::delete); }
        });
    }

    /** Whether some row still names the photo, in the caller's transaction. */
    boolean inUse(PrivatePhoto photo) {
        return Boolean.TRUE.equals(db.queryForObject("select " + String.join(" or ", uses) + " from (select cast(? as uuid) as id) p", Boolean.class, photo.id()));
    }

    Optional<FileSystemResource> read(UUID photo) {
        return Optional.of(path(photo)).filter(file -> Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)).map(FileSystemResource::new);
    }

    /**
     * Removes the photos on record that no row uses, the file first and then its row. Fails when a file stays, so the
     * job reports it; the row stays too, for the next run.
     */
    public void cleanup() {
        List<UUID> unused = db.queryForList("select p.id from " + records + " p where p.created_at < ? and not " + String.join(" and not ", uses), UUID.class,
            Timestamp.from(clock.instant().minus(IN_PROGRESS)));
        int failed = 0;
        for (UUID photo : unused) {
            if (delete(photo)) db.update("delete from " + records + " where id = ?", photo);
            else failed++;
        }
        if (failed > 0) throw new IllegalStateException(failed + " unused photos of " + records + " are still on disk");
    }

    /** Whether the file is gone. Without the directory nothing is known: the volume may be missing. */
    private boolean delete(UUID photo) {
        try {
            if (!Files.isDirectory(directory)) throw new IOException("The directory is missing");
            Files.deleteIfExists(path(photo));
            return true;
        } catch (IOException | RuntimeException e) {
            log.warn("Could not remove the photo {} of {}: {}", photo, records, e.getClass().getName());
            return false;
        }
    }

    private static WorkDomainException unavailable(IOException e) {
        log.warn("Could not store a private photo: {}", e.getClass().getName());
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", "file", "Não foi possível guardar a foto. Tente novamente.");
    }

    private Path path(UUID photo) { return directory.resolve(photo.toString()); }
}
