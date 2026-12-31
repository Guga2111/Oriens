package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.domain.PrivatePhoto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The photos of the saved meals. More than one row may show the same photo: a day on record keeps the id and the type
 * that the saved meal had, and the file stays while any of them names it.
 */
@Component
public class MealPhotoFiles extends PrivatePhotoFiles {
    /**
     * Every table that shows a meal photo, in its columns {@code user_id}, {@code photo_id} and {@code photo_type}. The
     * removal, the cleanup and the link all read this list: a table that is not here loses its photos.
     */
    static final List<String> TABLES = List.of("health_saved_meal", "health_nutrition_entry");
    private static final String FIND = TABLES.stream().map(table -> "select photo_type from " + table + " where user_id = :owner and photo_id = :photo")
        .collect(Collectors.joining(" union "));

    private final NamedParameterJdbcTemplate db;

    public MealPhotoFiles(JdbcTemplate db, Clock clock, @Value("${file.upload-meal-dir}") String directory) {
        super(db, clock, directory, "health_meal_photo", TABLES.stream().map(table -> new Use(table, "photo_id")).toList());
        this.db = new NamedParameterJdbcTemplate(db);
    }

    /**
     * Removes the file after the commit unless another row still shows it. Call it after flushing the change that let the
     * photo go, with the account locked: no other row can take the photo in between.
     */
    void releaseAfterCommit(PrivatePhoto photo) {
        if (photo != null && !inUse(photo)) deleteAfterCommit(photo);
    }

    /** The photo, when a row of this account shows it. */
    Optional<PrivatePhoto> find(Long owner, UUID photo) {
        return db.queryForList(FIND, Map.of("owner", owner, "photo", photo), String.class).stream().findFirst()
            .map(type -> new PrivatePhoto(photo, type));
    }
}
