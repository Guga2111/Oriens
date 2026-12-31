package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.ExerciseViews.PhotoLink;
import com.oriens.oriens_api.health.domain.ExercisePhoto;
import com.oriens.oriens_api.service.SignedLinks;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.UUID;

/** Signed links to the photos of custom exercises, with the key and the rules of the task attachments. */
@Component
class ExercisePhotoLinks {
    private final SignedLinks links;

    ExercisePhotoLinks(@Value("${ORIENS_ATTACHMENT_SIGNING_SECRET}") String secret, Clock clock) {
        links = new SignedLinks("exercise-photo", secret, clock);
    }

    /** Null when there is no photo. */
    PhotoLink issue(Long owner, ExercisePhoto photo) {
        if (photo == null) return null;
        SignedLinks.Link link = links.issue(owner, photo.id().toString());
        return new PhotoLink("/health/exercises/custom/photos/content/" + photo.id() + "?" + link.query(), photo.contentType(), link.expiresAt());
    }

    boolean allows(Long owner, UUID photo, Long expires, String signature) {
        return links.allows(owner, photo.toString(), expires, signature);
    }
}
