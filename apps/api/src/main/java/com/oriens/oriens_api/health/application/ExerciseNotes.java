package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseViews.NoteView;
import com.oriens.oriens_api.health.domain.ExerciseNote;
import com.oriens.oriens_api.health.domain.ExerciseRef;
import com.oriens.oriens_api.health.domain.ExerciseSource;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** The fixed note of an exercise, shown in every workout. A custom exercise already has one of its own. */
@Service
@Transactional
@RequiredArgsConstructor
public class ExerciseNotes {
    private static final NoteView NONE = new NoteView(null, 0);

    private final ExerciseNoteRepository notes;
    private final CatalogExerciseRepository catalog;
    private final CustomExerciseRepository custom;
    private final HealthWrites writes;

    /** Without a text, the note is removed. */
    public NoteView annotate(Long owner, Long catalogExerciseId, long expectedVersion, String text) {
        writes.lock(owner);
        if (!catalog.existsById(catalogExerciseId)) throw ExerciseLibrary.missing();
        Optional<ExerciseNote> current = notes.findByUserIdAndCatalogExerciseId(owner, catalogExerciseId);
        HealthWrites.checkVersion(current.map(ExerciseNote::getVersion).orElse(NONE.version()), expectedVersion);
        ExerciseNote note = current.orElseGet(() -> new ExerciseNote(owner, catalogExerciseId));
        note.write(text);
        return view(notes.saveAndFlush(note));
    }

    /** The note of each exercise, one query per source; an exercise without one has version 0 and no text. */
    @Transactional(readOnly = true)
    Map<ExerciseRef, NoteView> of(Long owner, Collection<ExerciseRef> exercises) {
        Map<ExerciseRef, NoteView> found = new HashMap<>();
        exercises.forEach(exercise -> found.put(exercise, NONE));
        notes.findByUserIdAndCatalogExerciseIdIn(owner, ExerciseLibrary.ids(exercises, ExerciseSource.CATALOG))
            .forEach(note -> found.put(ExerciseRef.of(ExerciseSource.CATALOG, note.getCatalogExerciseId()), view(note)));
        custom.findByUserIdAndIdIn(owner, ExerciseLibrary.ids(exercises, ExerciseSource.CUSTOM))
            .forEach(exercise -> found.put(ExerciseRef.of(ExerciseSource.CUSTOM, exercise.getId()), new NoteView(exercise.getNote(), exercise.getVersion())));
        return found;
    }

    private static NoteView view(ExerciseNote note) { return new NoteView(note.getNote(), note.getVersion()); }
}
