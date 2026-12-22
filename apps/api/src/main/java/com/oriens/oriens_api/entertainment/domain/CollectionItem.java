package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** A library entry inside a collection, at its manual position (0 first). */
@Entity
@Table(name = "collection_item")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CollectionItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(name = "collection_id", nullable = false, updatable = false) private Long collectionId;
    @Column(name = "entry_id", nullable = false, updatable = false) private Long entryId;
    @Column(nullable = false) private int position;
    @Column(nullable = false, updatable = false) private Instant createdAt;

    public CollectionItem(Long userId, Long collectionId, Long entryId, int position, Instant now) {
        this.userId = userId;
        this.collectionId = collectionId;
        this.entryId = entryId;
        this.position = position;
        this.createdAt = now;
    }

    public void moveTo(int position) { this.position = position; }
}
