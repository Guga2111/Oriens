package com.oriens.oriens_api.entertainment.domain;

import java.util.Collection;
import java.util.Comparator;

/**
 * One anime-lists entry cut out of a TMDB series: the Japanese season {@code japaneseSeason} (null when anime-lists
 * does not know it) starts after {@code episodeOffset} episodes of TMDB season {@code tmdbSeason} (1 or more).
 * {@code sourceKey} is the entry's stable key in anime-lists (its AniDB id).
 */
public record AnimeSeasonSlice(String sourceKey, int tmdbTvId, int tmdbSeason, int episodeOffset, Integer japaneseSeason) {
    /** The slices of a series in Japanese order; a season released in parts keeps them in TMDB order. */
    public static final Comparator<AnimeSeasonSlice> JAPANESE_ORDER = Comparator.comparingInt(AnimeSeasonSlice::season)
        .thenComparingInt(AnimeSeasonSlice::tmdbSeason).thenComparingInt(AnimeSeasonSlice::episodeOffset);

    /**
     * Episodes in this slice: the offset of the next slice of the same TMDB season minus this offset, or, for the
     * last one, the season's episodes minus this offset. Frieren T2: offset 28 in a 38-episode season is 10.
     */
    public int episodeCount(Collection<AnimeSeasonSlice> series, int seasonEpisodes) {
        int end = series.stream()
            .filter(s -> s.tmdbTvId == tmdbTvId && s.tmdbSeason == tmdbSeason && s.episodeOffset > episodeOffset)
            .mapToInt(AnimeSeasonSlice::episodeOffset).min().orElse(seasonEpisodes);
        return Math.max(0, end - episodeOffset);
    }

    /** The Japanese season, else the TMDB season. */
    public int season() {
        return japaneseSeason == null ? tmdbSeason : japaneseSeason;
    }

    /** "<series> — Nª temporada", N being {@link #season()}. */
    public String title(String seriesTitle) {
        return seriesTitle + " — " + season() + "ª temporada";
    }
}
