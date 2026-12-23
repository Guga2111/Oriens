-- V28: Anime movies of each TMDB series (Oriens #242), paired by anime-lists through the TVDB series they share.
-- Strictly additive; public data, no owner. Written with anime_season_slice by the weekly job.
CREATE TABLE anime_series_movie (
    tmdb_tv_id integer NOT NULL CHECK (tmdb_tv_id > 0),
    tmdb_movie_id integer NOT NULL CHECK (tmdb_movie_id > 0),
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (tmdb_tv_id, tmdb_movie_id)
);
