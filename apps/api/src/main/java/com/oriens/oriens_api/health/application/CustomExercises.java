package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.application.ExerciseViews.CustomExerciseView;
import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.domain.*;
import com.oriens.oriens_api.service.WorkHomeService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.time.Clock;
import java.util.UUID;

/** The exercises an account creates, with a main muscle always and up to two private photos. */
@Service
@Transactional
@RequiredArgsConstructor
public class CustomExercises {
    private final CustomExerciseRepository exercises;
    private final RoutineExerciseRepository planned;
    private final SessionExerciseRepository performed;
    private final ExercisePhotoFiles files;
    private final ExercisePhotoLinks links;
    private final HealthWrites writes;
    private final TransactionTemplate tx;
    private final Clock clock;

    public record Photo(Resource file, String contentType) {}

    @Transactional(readOnly = true)
    public CustomExerciseView get(Long owner, Long id) {
        return view(owned(owner, id));
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long id) {
        return exercises.existsByIdAndUserId(id, owner);
    }

    public CustomExerciseView create(Long owner, ExerciseDetails details) {
        writes.lock(owner);
        check(details);
        return saved(new CustomExercise(owner, details, clock.instant()));
    }

    /** Replaces everything but the photos, which have their own routes. */
    public CustomExerciseView edit(Long owner, Long id, long expectedVersion, ExerciseDetails details) {
        CustomExercise exercise = locked(owner, id, expectedVersion);
        check(details);
        exercise.describe(details);
        return saved(exercise);
    }

    /** Replaces only the fixed note, which the live workout shows and edits. */
    public NoteView annotate(Long owner, Long id, long expectedVersion, String note) {
        CustomExercise exercise = locked(owner, id, expectedVersion);
        exercise.annotate(note);
        exercises.flush();
        return new NoteView(exercise.getNote(), exercise.getVersion());
    }

    /**
     * Takes the exercise out of the library and of every routine. The sessions keep it: with any, the row stays only as
     * an identity, without its note, link and photos.
     */
    public void delete(Long owner, Long id, long expectedVersion) {
        CustomExercise exercise = locked(owner, id, expectedVersion);
        files.deleteAfterCommit(exercise.getStartPhoto(), exercise.getEndPhoto());
        planned.deleteByCustomExercise(owner, id);
        if (performed.existsByUserIdAndExerciseCustomExerciseId(owner, id)) exercise.retire(clock.instant());
        else exercises.delete(exercise);
        exercises.flush();
    }

    /**
     * Puts the photo in its position, in the place of the one that was there. The photo is committed to the record before
     * its file exists, in a transaction of its own that ends before the next one starts: an upload never holds two
     * connections. The second one checks everything again, as the exercise may have changed in between.
     */
    @Transactional(propagation = Propagation.NEVER)
    public CustomExerciseView putPhoto(Long owner, Long id, long expectedVersion, PhotoPosition position, MultipartFile file) {
        ExercisePhoto photo = tx.execute(status -> {
            locked(owner, id, expectedVersion);
            return files.register(file);
        });
        return tx.execute(status -> {
            CustomExercise exercise = locked(owner, id, expectedVersion);
            files.write(photo, file);
            files.deleteAfterCommit(exercise.photo(position));
            exercise.place(position, photo);
            return saved(exercise);
        });
    }

    public CustomExerciseView removePhoto(Long owner, Long id, long expectedVersion, PhotoPosition position) {
        CustomExercise exercise = locked(owner, id, expectedVersion);
        if (exercise.photo(position) == null) throw missingPhoto();
        files.deleteAfterCommit(exercise.photo(position));
        exercise.place(position, null);
        return saved(exercise);
    }

    /** The link stands for the session, but the photo must still belong to its owner. */
    @Transactional(readOnly = true)
    public Photo photo(Long owner, UUID photo, Long expires, String signature) {
        if (!links.allows(owner, photo, expires, signature)) throw missingPhoto();
        CustomExercise exercise = exercises.findByOwnerAndPhoto(owner, photo).orElseThrow(CustomExercises::missingPhoto);
        ExercisePhoto start = exercise.getStartPhoto();
        String type = (start != null && start.id().equals(photo) ? start : exercise.getEndPhoto()).contentType();
        return new Photo(files.read(photo).orElseThrow(CustomExercises::missingPhoto), type);
    }

    private static void check(ExerciseDetails details) {
        if (details.secondaryMuscles().contains(details.primaryMuscle()))
            throw new WorkDomainException("INVALID_REQUEST", "secondaryMuscles", "O músculo primário não pode ser também secundário.");
        if (details.link() != null && !webAddress(details.link()))
            throw new WorkDomainException("INVALID_REQUEST", "link", "Informe um endereço HTTPS válido.");
    }

    /** The rule of the quick links, without the pages of the app that those also accept. */
    private static boolean webAddress(String link) {
        return link.regionMatches(true, 0, "https://", 0, 8) && WorkHomeService.validUrl(link);
    }

    private CustomExercise locked(Long owner, Long id, long expectedVersion) {
        writes.lock(owner);
        CustomExercise exercise = owned(owner, id);
        HealthWrites.checkVersion(exercise.getVersion(), expectedVersion);
        return exercise;
    }

    private CustomExercise owned(Long owner, Long id) {
        return exercises.findByIdAndUserId(id, owner)
            .orElseThrow(ExerciseLibrary::missing);
    }

    private static WorkDomainException missingPhoto() {
        return new WorkDomainException("NOT_FOUND", null, "Foto não encontrada.");
    }

    private CustomExerciseView saved(CustomExercise exercise) {
        return view(exercises.saveAndFlush(exercise));
    }

    private CustomExerciseView view(CustomExercise e) {
        return new CustomExerciseView(e.getId(), e.getVersion(), e.getName(), e.getPrimaryMuscle(), e.getSecondaryMuscles(),
            e.getEquipment(), e.getNote(), e.getLink(), links.issue(e.getUserId(), e.getStartPhoto()), links.issue(e.getUserId(), e.getEndPhoto()));
    }
}
