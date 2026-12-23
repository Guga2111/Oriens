package com.oriens.oriens_api.entertainment.domain;

/** A TMDB movie that anime-lists places in the same TVDB series as the TMDB series {@code tmdbTvId}. */
public record AnimeSeriesMovie(int tmdbTvId, int tmdbMovieId) {}
