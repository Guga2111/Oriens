package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;

import java.util.List;

/** Port to the anime-lists mapping that cuts TMDB series into Japanese seasons. */
public interface AnimeSliceSource {
    /** Every slice of the current list; a failure is a {@link CatalogSourceException}. */
    List<AnimeSeasonSlice> slices();
}
