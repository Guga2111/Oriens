package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;

/**
 * A collection with what its card shows: the item count, the media types inside (in the catalog's type order) and the
 * first four items for the cover mosaic. {@code version} goes to the next If-Match on the collection, including a reorder.
 */
@Schema(name = "EntertainmentCollection")
public record CollectionView(
    Long id, long version, String name, String description, int itemCount, List<MediaType> types,
    List<LibraryEntryView.Item> covers, Instant createdAt, Instant updatedAt
) {
    /** The collection and its entries in the manual order. */
    @Schema(name = "EntertainmentCollectionDetail")
    public record Detail(CollectionView collection, List<LibraryEntryView> items) {}
}
