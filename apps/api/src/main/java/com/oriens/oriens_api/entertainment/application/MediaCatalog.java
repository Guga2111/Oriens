package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaItem;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

/** Writes the shared snapshot. Never called with a source request open: the item is fetched before. */
@Service
@RequiredArgsConstructor
public class MediaCatalog {
    private final MediaItemRepository items;
    private final MediaExternalRefRepository refs;
    private final Clock clock;

    /**
     * Creates the item and its reference, or refreshes the item that already holds the reference. Two first
     * resolutions racing on one reference: the loser fails on the (provider, external_id) unique key and rolls back.
     */
    @Transactional
    public MediaItemView upsert(ExternalRef ref, CatalogItem item) {
        Instant now = Instant.now(clock);
        MediaExternalRef existing = refs.lockByRef(ref.provider(), ref.externalId()).orElse(null);
        MediaItem media = existing == null ? new MediaItem(now) : existing.getItem();
        media.refresh(item, now);
        if (existing == null) {
            items.save(media);
            refs.saveAndFlush(new MediaExternalRef(media, ref));
        }
        return MediaItemView.of(media, ref);
    }
}
