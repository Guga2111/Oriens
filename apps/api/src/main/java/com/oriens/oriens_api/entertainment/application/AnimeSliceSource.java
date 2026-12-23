package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;
import com.oriens.oriens_api.entertainment.domain.AnimeSeriesMovie;

import java.util.List;
import java.util.Optional;

/** Port to the anime-lists mapping that cuts TMDB series into Japanese seasons and ties anime movies to them. */
public interface AnimeSliceSource {
    /** Every slice and movie of one version of the list; {@code version} is the source's validator (its ETag). */
    record Download(String version, List<AnimeSeasonSlice> slices, List<AnimeSeriesMovie> movies) {}

    /**
     * The current list, or empty when it has not changed since {@code knownVersion} (null always reads the list).
     * A failure, or a list without any slice, is a {@link CatalogSourceException}.
     */
    Optional<Download> fetch(String knownVersion);
}
