package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.List;

/**
 * An exercise created by one account, with up to two private photos: the start and the end of the movement. One that was
 * deleted after a session used it stays in the table, as the history needs its id, but no query finds it.
 */
@Entity
@SQLRestriction("deleted_at is null")
@Table(name = "health_custom_exercise")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomExercise {
    public static final int NAME_MAX = 80;
    public static final int NOTE_MAX = 500;
    public static final int LINK_MAX = 2048;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, length = NAME_MAX) private String name;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private MuscleGroup primaryMuscle;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<MuscleGroup> secondaryMuscles;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private Equipment equipment;
    @Column(length = NOTE_MAX) private String note;
    @Column(length = LINK_MAX) private String link;
    @Embedded
    @AttributeOverride(name = "id", column = @Column(name = "start_photo_id"))
    @AttributeOverride(name = "contentType", column = @Column(name = "start_photo_type", length = 10))
    private ExercisePhoto startPhoto;
    @Embedded
    @AttributeOverride(name = "id", column = @Column(name = "end_photo_id"))
    @AttributeOverride(name = "contentType", column = @Column(name = "end_photo_type", length = 10))
    private ExercisePhoto endPhoto;
    @Column(nullable = false, columnDefinition = "text") private String searchText;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    private Instant deletedAt;
    @Version private long version;

    public CustomExercise(Long userId, ExerciseDetails details, Instant now) {
        this.userId = userId;
        this.createdAt = now;
        describe(details);
    }

    /** Replaces everything but the photos. */
    public void describe(ExerciseDetails details) {
        name = details.name();
        primaryMuscle = details.primaryMuscle();
        secondaryMuscles = details.secondaryMuscles();
        equipment = details.equipment();
        note = details.note();
        link = details.link();
        searchText = ExerciseSearchText.of(name, List.of(), primaryMuscle, equipment);
    }

    public void annotate(String note) { this.note = note; }

    /** Leaves the row only as the identity of the exercise in the history, without what the person wrote or sent. */
    public void retire(Instant now) {
        deletedAt = now;
        note = null;
        link = null;
        startPhoto = null;
        endPhoto = null;
    }

    public ExercisePhoto photo(PhotoPosition position) {
        return position == PhotoPosition.START ? startPhoto : endPhoto;
    }

    /** Puts a photo in its position, or takes it out with null. */
    public void place(PhotoPosition position, ExercisePhoto photo) {
        if (position == PhotoPosition.START) startPhoto = photo;
        else endPhoto = photo;
    }
}
