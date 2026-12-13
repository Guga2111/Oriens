package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Unified search: one group per requested type, in MediaType order; each group keeps its source's order. */
@Schema(name = "EntertainmentSearchResult")
public record CatalogSearchResult(List<Group> groups) {
    /** Every reference of the result, to look up the account's entries in one go. */
    public List<ExternalRef> refs() {
        return groups.stream().flatMap(g -> g.items().stream()).map(Item::ref).toList();
    }

    /** The same result with each item's library entry of the account, when it has one. */
    public CatalogSearchResult withEntries(Map<ExternalRef, LibraryEntryView> entries) {
        return new CatalogSearchResult(groups.stream().map(g -> new Group(g.type(), g.status(), g.message(),
            g.items().stream().map(i -> i.withEntry(entries.get(i.ref()))).toList())).toList());
    }

    @Schema(name = "EntertainmentSearchStatus")
    public enum Status { OK, FAILED, UNAVAILABLE }

    /** FAILED: the source errored or timed out; UNAVAILABLE: no source is configured. {@code message} is for the user. */
    @Schema(name = "EntertainmentSearchGroup")
    public record Group(MediaType type, Status status, String message, List<Item> items) {}

    /**
     * {@code authors}: a book's authors in the source's order (empty for other types). {@code sourceUrl}: the item's
     * page at its source (each Google Books result links to its page), or null. {@code externalRating}: the source's
     * score on a 0–10 scale, or null. {@code entry}: the account's library entry of this item, or null when it is not
     * in the library.
     */
    @Schema(name = "EntertainmentSearchItem")
    public record Item(ExternalRef ref, MediaType type, String title, String originalTitle, Integer releaseYear, ImageSet images,
                       List<String> authors, String sourceUrl, BigDecimal externalRating, LibraryEntryView entry) {
        Item withEntry(LibraryEntryView libraryEntry) {
            return new Item(ref, type, title, originalTitle, releaseYear, images, authors, sourceUrl, externalRating, libraryEntry);
        }
    }
}
