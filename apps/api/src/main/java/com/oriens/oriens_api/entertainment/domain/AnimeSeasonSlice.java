package com.oriens.oriens_api.entertainment.domain;

/**
 * One anime-lists entry cut out of a TMDB series: the Japanese season {@code japaneseSeason} starts after
 * {@code episodeOffset} episodes of TMDB season {@code tmdbSeason} (null when the entry maps the whole series).
 * {@code sourceKey} is the entry's stable key in anime-lists.
 */
public record AnimeSeasonSlice(String sourceKey, int tmdbTvId, Integer tmdbSeason, int episodeOffset, Integer japaneseSeason) {}
