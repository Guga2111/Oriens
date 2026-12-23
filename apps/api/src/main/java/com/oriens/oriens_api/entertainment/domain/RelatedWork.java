package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

/** A work the source or anime-lists ties to an item, and how. */
public record RelatedWork(Relation relation, CatalogItem item) {
    /**
     * FRANCHISE: a movie of the item's collection, the item itself included. PREVIOUS_SEASON and NEXT_SEASON: the
     * neighbouring Japanese seasons. ANIME_MOVIE: a movie of the anime. RECOMMENDATION: suggested by the source.
     */
    @Schema(name = "EntertainmentRelation")
    public enum Relation { FRANCHISE, PREVIOUS_SEASON, NEXT_SEASON, ANIME_MOVIE, RECOMMENDATION }
}
