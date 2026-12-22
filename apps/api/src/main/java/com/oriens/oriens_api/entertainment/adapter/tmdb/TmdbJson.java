package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.List;

/** TMDB response shapes, read with snake_case names. They never leave this package. */
final class TmdbJson {
    private TmdbJson() {}

    /** {@code totalPages} only matters to discover, which pages through the results. */
    record Page(List<Result> results, Integer totalPages) {}

    /** A search or discover result; {@code mediaType} is only set by the multi search. */
    record Result(Long id, String mediaType, String title, String name, String originalTitle, String originalName,
                  String overview, String releaseDate, String firstAirDate, String posterPath, String backdropPath,
                  BigDecimal voteAverage, Integer voteCount) {}

    record Genre(String name) {}

    /** The JustWatch availability by country; only Brazil is read. */
    record WatchProviders(WatchRegions results) {}

    record WatchRegions(@JsonProperty("BR") WatchRegion br) {}

    record WatchRegion(String link, List<WatchProvider> flatrate, List<WatchProvider> free, List<WatchProvider> ads,
                       List<WatchProvider> rent, List<WatchProvider> buy) {}

    record WatchProvider(String providerName) {}

    record Movie(Long id, String title, String originalTitle, String overview, String releaseDate, String posterPath,
                 String backdropPath, List<Genre> genres, BigDecimal voteAverage, Integer voteCount, Integer runtime) {}

    record Tv(Long id, String name, String originalName, String overview, String firstAirDate, String posterPath,
              String backdropPath, List<Genre> genres, BigDecimal voteAverage, Integer voteCount,
              List<Integer> episodeRunTime, Boolean inProduction, Episode lastEpisodeToAir, Episode nextEpisodeToAir,
              List<SeasonSummary> seasons) {}

    record SeasonSummary(Integer seasonNumber, Integer episodeCount) {}

    record Season(Integer seasonNumber, String posterPath, List<Episode> episodes) {}

    record Episode(Integer seasonNumber, Integer episodeNumber, String name, String airDate, Integer runtime) {}
}
