package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Links a canonical item to its id at one source; (provider, external_id) is unique. */
@Entity
@Table(name = "media_external_ref")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MediaExternalRef {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "media_item_id", nullable = false)
    private MediaItem item;
    @Column(nullable = false, length = 40) private String provider;
    @Column(nullable = false, length = 100) private String externalId;

    public MediaExternalRef(MediaItem item, ExternalRef ref) {
        this.item = item;
        this.provider = ref.provider();
        this.externalId = ref.externalId();
    }
}
