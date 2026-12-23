package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;
import com.oriens.oriens_api.entertainment.domain.AnimeSeriesMovie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.*;
import java.util.stream.Collectors;

/**
 * The anime-lists slices in {@code anime_season_slice} and the movies of each series in {@code anime_series_movie}
 * (public data, no owner). The job replaces the whole list in one
 * transaction, so readers see either the last good version or the new one, never a mix.
 */
@Repository
public class AnimeSlices {
    private static final int INSERT_BATCH = 1_000;
    private static final RowMapper<AnimeSeasonSlice> ROW = (rs, n) -> new AnimeSeasonSlice(rs.getString("source_key"),
        rs.getInt("tmdb_tv_id"), rs.getInt("tmdb_season"), rs.getInt("episode_offset"), rs.getObject("japanese_season", Integer.class));

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final Clock clock;

    public AnimeSlices(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
        this.clock = clock;
    }

    /** Whether the list still has to be loaded: either table is empty, as the movies' is right after its migration. */
    public boolean isEmpty() {
        return !Boolean.TRUE.equals(jdbc.queryForObject("""
            select exists (select 1 from anime_season_slice) and exists (select 1 from anime_series_movie)
            """, Boolean.class));
    }

    @Transactional
    public void replace(List<AnimeSeasonSlice> slices, List<AnimeSeriesMovie> movies) {
        Timestamp now = Timestamp.from(clock.instant());
        jdbc.update("delete from anime_season_slice");
        jdbc.batchUpdate("""
            insert into anime_season_slice (source_key, tmdb_tv_id, tmdb_season, episode_offset, japanese_season, updated_at)
            values (?, ?, ?, ?, ?, ?)
            """, slices, INSERT_BATCH, (ps, s) -> {
            ps.setString(1, s.sourceKey());
            ps.setInt(2, s.tmdbTvId());
            ps.setInt(3, s.tmdbSeason());
            ps.setInt(4, s.episodeOffset());
            ps.setObject(5, s.japaneseSeason());
            ps.setTimestamp(6, now);
        });
        jdbc.update("delete from anime_series_movie");
        jdbc.batchUpdate("insert into anime_series_movie (tmdb_tv_id, tmdb_movie_id, updated_at) values (?, ?, ?)",
            movies, INSERT_BATCH, (ps, m) -> {
                ps.setInt(1, m.tmdbTvId());
                ps.setInt(2, m.tmdbMovieId());
                ps.setTimestamp(3, now);
            });
    }

    public Optional<AnimeSeasonSlice> find(String sourceKey) {
        return jdbc.query("select * from anime_season_slice where source_key = ?", ROW, sourceKey).stream().findFirst();
    }

    /** The TMDB ids of the anime movies of one TMDB series, in id order. */
    public List<Integer> movies(int tmdbTvId) {
        return jdbc.queryForList("select tmdb_movie_id from anime_series_movie where tmdb_tv_id = ? order by tmdb_movie_id",
            Integer.class, tmdbTvId);
    }

    /** The slices of each given TMDB series, in one query, each list in TMDB order; a series without slices is absent. */
    public Map<Integer, List<AnimeSeasonSlice>> forSeries(Collection<Integer> tmdbTvIds) {
        if (tmdbTvIds.isEmpty()) return Map.of();
        return named.query("select * from anime_season_slice where tmdb_tv_id in (:ids) order by tmdb_season, episode_offset, source_key",
                Map.of("ids", Set.copyOf(tmdbTvIds)), ROW).stream()
            .collect(Collectors.groupingBy(AnimeSeasonSlice::tmdbTvId, LinkedHashMap::new, Collectors.toList()));
    }
}
