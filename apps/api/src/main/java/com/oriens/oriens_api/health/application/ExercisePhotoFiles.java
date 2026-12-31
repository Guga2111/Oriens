package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.CustomExercise;
import com.oriens.oriens_api.health.domain.ExercisePhoto;
import com.oriens.oriens_api.service.ImageUploads;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.DirectoryIteratorException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Stream;

/**
 * The photo files of the custom exercises, each named by the id of its photo in a directory that is never served
 * directly. A file goes as soon as its photo does; what a crash or a deleted account leaves behind goes in the cleanup.
 */
@Component
@Slf4j
public class ExercisePhotoFiles {
    /** A file this new may belong to a request whose photo is not committed yet. */
    static final Duration IN_PROGRESS = Duration.ofMinutes(10);
    private static final int BATCH = 500;

    private final CustomExerciseRepository exercises;
    private final Clock clock;
    private final Path directory;

    public ExercisePhotoFiles(CustomExerciseRepository exercises, Clock clock, @Value("${file.upload-exercise-dir}") String directory) {
        this.exercises = exercises;
        this.clock = clock;
        this.directory = Path.of(directory).toAbsolutePath().normalize();
    }

    /** Validates and writes a photo in the caller's transaction; if that is undone, the file goes too. */
    ExercisePhoto store(MultipartFile file) {
        try {
            ExercisePhoto photo = new ExercisePhoto(UUID.randomUUID(), ImageUploads.photoType(file, "file"));
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    // With an unknown outcome the photo may exist: the cleanup decides.
                    if (status == STATUS_ROLLED_BACK) delete(photo.id());
                }
            });
            Files.createDirectories(directory);
            try (InputStream content = file.getInputStream()) { Files.copy(content, path(photo.id())); }
            return photo;
        } catch (IOException e) {
            log.warn("Could not store an exercise photo: {}", e.getClass().getName());
            throw new WorkDomainException("TEMPORARILY_UNAVAILABLE", "file", "Não foi possível guardar a foto. Tente novamente.");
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
        return Optional.of(path(photo)).filter(ExercisePhotoFiles::regular).map(FileSystemResource::new);
    }

    /** Removes the files that no exercise uses any more. Fails when one stays, so the job reports it and tries again. */
    public void cleanup() {
        List<UUID> settled = settled();
        int failed = 0;
        for (int from = 0; from < settled.size(); from += BATCH) {
            Set<UUID> unused = new HashSet<>(settled.subList(from, Math.min(from + BATCH, settled.size())));
            for (CustomExercise exercise : exercises.findAllUsing(List.copyOf(unused)))
                Stream.of(exercise.getStartPhoto(), exercise.getEndPhoto()).filter(Objects::nonNull).map(ExercisePhoto::id).forEach(unused::remove);
            for (UUID photo : unused) if (!delete(photo)) failed++;
        }
        if (failed > 0) throw new IllegalStateException(failed + " unused exercise photos are still on disk");
    }

    /** The photos on disk, but the ones that may still be on their way into the database. */
    private List<UUID> settled() {
        if (!Files.isDirectory(directory)) return List.of();
        Instant cutoff = clock.instant().minus(IN_PROGRESS);
        List<UUID> found = new ArrayList<>();
        try (DirectoryStream<Path> files = Files.newDirectoryStream(directory, file ->
                regular(file) && Files.getLastModifiedTime(file).toInstant().isBefore(cutoff))) {
            for (Path file : files) photoId(file).ifPresent(found::add);
        } catch (IOException | DirectoryIteratorException e) {
            throw new IllegalStateException("Could not list the exercise photos", e);
        }
        return found;
    }

    /** Anything not named like a photo is not ours to remove. */
    private static Optional<UUID> photoId(Path file) {
        String name = file.getFileName().toString();
        try {
            return Optional.of(UUID.fromString(name)).filter(id -> id.toString().equals(name));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    private boolean delete(UUID photo) {
        try {
            Files.deleteIfExists(path(photo));
            return true;
        } catch (IOException | RuntimeException e) {
            log.warn("Could not remove the exercise photo {}: {}", photo, e.getClass().getName());
            return false;
        }
    }

    private Path path(UUID photo) { return directory.resolve(photo.toString()); }

    private static boolean regular(Path file) { return Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS); }
}
