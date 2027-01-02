package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.*;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;

/** What the exercise routes answer. Every media address is relative to the API base, as the attachments' are. */
public final class ExerciseViews {
    private ExerciseViews() {}

    /**
     * One row of the library. The id is unique within its source only. {@code thumbnailUrl} is a still image: the poster of
     * a catalogue exercise, or a link of five minutes to the first photo of a custom one, null when it has none.
     */
    @Schema(name = "HealthExerciseSummary")
    public record ExerciseSummary(ExerciseSource source, Long id, String name, MuscleGroup primaryMuscle,
                                  List<MuscleGroup> secondaryMuscles, Equipment equipment, String thumbnailUrl) {}

    /** {@code posterUrl} is the still first frame of {@code animationUrl}. The credit must be shown with them. */
    @Schema(name = "HealthCatalogExercise")
    public record CatalogExerciseView(Long id, String name, MuscleGroup primaryMuscle, List<MuscleGroup> secondaryMuscles,
                                      Equipment equipment, List<String> steps, List<String> tips, String animationUrl,
                                      String posterUrl, Attribution attribution) {}

    /** The credit that the licence of the source demands. */
    @Schema(name = "HealthExerciseAttribution")
    public record Attribution(String title, String author, String url, String license, String licenseUrl, String changes) {}

    /** {@code version} goes to the If-Match of an edit, a photo change or a removal. */
    @Schema(name = "HealthCustomExercise")
    public record CustomExerciseView(Long id, long version, String name, MuscleGroup primaryMuscle, List<MuscleGroup> secondaryMuscles,
                                     Equipment equipment, String note, String link, PhotoLink startPhoto, PhotoLink endPhoto) {}

    /** The fixed note of the person on an exercise. {@code version} goes to the If-Match of its edit; 0 before the first one. */
    @Schema(name = "HealthExerciseNote")
    public record NoteView(String text, long version) {}

    /** A link that opens the photo without a session until it expires; read the exercise again for a new one. */
    @Schema(name = "HealthExercisePhoto")
    public record PhotoLink(String url, String contentType, Instant expiresAt) {}
}
