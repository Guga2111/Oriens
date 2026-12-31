package com.oriens.oriens_api.health.domain;

import jakarta.persistence.Embeddable;

import java.util.UUID;

/** A private photo. Its id also names the file, so a new photo never reuses the file of an old one. */
@Embeddable
public record ExercisePhoto(UUID id, String contentType) {}
