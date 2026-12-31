package com.oriens.oriens_api.health.application;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/** The photos of the custom exercises. */
@Component
public class ExercisePhotoFiles extends PrivatePhotoFiles {
    public ExercisePhotoFiles(JdbcTemplate db, Clock clock, @Value("${file.upload-exercise-dir}") String directory) {
        super(db, clock, directory, "health_exercise_photo",
            List.of(new Use("health_custom_exercise", "start_photo_id"), new Use("health_custom_exercise", "end_photo_id")));
    }
}
