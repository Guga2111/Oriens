package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * One account's collection: a named, manually ordered group of library entries of any media type. Adding, removing or
 * reordering its items touches it, so its version answers for the order too.
 */
@Entity
@Table(name = "collection")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MediaCollection {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, length = 80) private String name;
    @Column(length = 500) private String description;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Column(nullable = false) private Instant updatedAt;
    @Version private long version;

    public MediaCollection(Long userId, String name, String description, Instant now) {
        this.userId = userId;
        this.name = name;
        this.description = description;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void rename(String name, String description, Instant now) {
        this.name = name;
        this.description = description;
        touch(now);
    }

    /** Marks a change of the items; the caller moves the version. */
    public void touch(Instant now) { this.updatedAt = now; }
}
