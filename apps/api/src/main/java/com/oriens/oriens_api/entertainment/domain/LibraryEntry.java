package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** One account's entry for a catalog item. Its status mirrors the latest cycle and is PLANNED without one. */
@Entity
@Table(name = "library_entry")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LibraryEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(name = "media_item_id", nullable = false, updatable = false) private Long mediaItemId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 12) private ConsumptionStatus status;
    @Column(nullable = false) private boolean favorite;
    private Instant pinnedAt;
    @Column(nullable = false) private Instant lastActivityAt;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public LibraryEntry(Long userId, Long mediaItemId, Instant now) {
        this.userId = userId;
        this.mediaItemId = mediaItemId;
        this.status = ConsumptionStatus.PLANNED;
        this.lastActivityAt = now;
        this.createdAt = now;
    }

    public void setFavorite(boolean favorite) { this.favorite = favorite; }

    /** Pinning keeps the first pin time, so re-pinning does not reorder the pinned entries. */
    public void pin(boolean pinned, Instant now) {
        if (!pinned) pinnedAt = null;
        else if (pinnedAt == null) pinnedAt = now;
    }

    /** Mirrors the latest cycle's state after a record or state change, which is also the latest activity. */
    public void follow(ConsumptionStatus latest, Instant now) {
        status = latest;
        lastActivityAt = now;
    }
}
