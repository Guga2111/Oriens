package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The fixed note of an account on a catalogue exercise. A custom exercise keeps the note in itself. */
@Entity
@Table(name = "health_exercise_note")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ExerciseNote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private Long catalogExerciseId;
    @Column(length = CustomExercise.NOTE_MAX) private String note;
    /** Starts at 1, as in the profile: the API answers 0 while there is no row. */
    @Version private long version = 1;

    public ExerciseNote(Long userId, Long catalogExerciseId) {
        this.userId = userId;
        this.catalogExerciseId = catalogExerciseId;
    }

    public void write(String note) { this.note = note; }
}
