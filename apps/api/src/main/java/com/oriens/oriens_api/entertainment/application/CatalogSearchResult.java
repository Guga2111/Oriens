package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** Unified search: one group per requested type, in MediaType order; each group keeps its source's order. */
@Schema(name = "EntertainmentSearchResult")
public record CatalogSearchResult(List<Group> groups) {
    @Schema(name = "EntertainmentSearchStatus")
    public enum Status { OK, FAILED, UNAVAILABLE }

    /** FAILED: the source errored or timed out; UNAVAILABLE: no source is configured. {@code message} is for the user. */
    @Schema(name = "EntertainmentSearchGroup")
    public record Group(MediaType type, Status status, String message, List<Item> items) {}

    /**
     * {@code authors}: a book's authors in the source's order (empty for other types). {@code sourceUrl}: the item's
     * page at its source (each Google Books result links to its page), or null.
     */
    @Schema(name = "EntertainmentSearchItem")
    public record Item(ExternalRef ref, MediaType type, String title, String originalTitle, Integer releaseYear, ImageSet images,
                       List<String> authors, String sourceUrl) {}
}
