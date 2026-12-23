package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.AnimeSeasonSlice;
import com.oriens.oriens_api.entertainment.domain.AnimeSeriesMovie;
import org.springframework.http.HttpHeaders;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.*;

/**
 * Reads {@code anime-list-mini.json} from anime-lists with a conditional GET ({@code If-None-Match}). Only entries
 * with a TMDB series ({@code themoviedb_id.tv}) and a TMDB season of 1 or more become slices: season 0 holds
 * specials, OVAs and movies, and an entry without season (One Piece) leaves its series as TMDB has it. The key is the
 * AniDB id; of two entries on the same series, season and offset, the first one in the file is kept. An entry with TMDB
 * movies ({@code themoviedb_id.movie}) never names a TMDB series: it is a movie of the TMDB series whose own entries
 * share its {@code tvdb_id}, the only link the file has. A movie without one belongs to no series. A malformed
 * entry is skipped; a list that is unreadable, too big or without any slice fails the whole read.
 */
class AnimeListsSliceSource implements AnimeSliceSource {
    static final String PATH = "/Fribb/anime-lists/master/anime-list-mini.json";
    /** The file has about 6 MB; anything far bigger is not the expected list. */
    static final int MAX_BYTES = 16 * 1024 * 1024;
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final RestClient http;

    AnimeListsSliceSource(RestClient http) {
        this.http = http;
    }

    @Override
    public Optional<Download> fetch(String knownVersion) {
        Optional<Download> download;
        try {
            download = http.get().uri(PATH)
                .headers(h -> { if (knownVersion != null) h.setIfNoneMatch(knownVersion); })
                .exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status == 304) return Optional.empty();
                    if (status < 200 || status > 299) throw new CatalogSourceException("anime-lists status " + status);
                    return Optional.of(read(response.getHeaders().getETag(), body(response.getBody())));
                });
        } catch (CatalogSourceException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new CatalogSourceException("anime-lists request failed: " + e.getClass().getSimpleName());
        }
        return download;
    }

    private static byte[] body(InputStream in) throws IOException {
        byte[] bytes = in.readNBytes(MAX_BYTES + 1);
        if (bytes.length > MAX_BYTES) throw new CatalogSourceException("anime-lists list larger than " + MAX_BYTES + " bytes");
        return bytes;
    }

    static Download read(String version, byte[] body) {
        JsonNode root;
        try {
            root = JSON.readTree(body);
        } catch (RuntimeException e) {
            throw new CatalogSourceException("anime-lists list unreadable: " + e.getClass().getSimpleName());
        }
        if (root == null || !root.isArray()) throw new CatalogSourceException("anime-lists list is not an array");
        return new Download(version, slices(root), movies(root));
    }

    private static List<AnimeSeasonSlice> slices(JsonNode root) {
        Map<String, AnimeSeasonSlice> byPlace = new LinkedHashMap<>();
        Set<String> keys = new HashSet<>();
        for (JsonNode entry : root) {
            AnimeSeasonSlice slice = slice(entry);
            if (slice != null && keys.add(slice.sourceKey()))
                byPlace.putIfAbsent(slice.tmdbTvId() + "/" + slice.tmdbSeason() + "/" + slice.episodeOffset(), slice);
        }
        if (byPlace.isEmpty()) throw new CatalogSourceException("anime-lists list without slices");
        return List.copyOf(byPlace.values());
    }

    private static List<AnimeSeriesMovie> movies(JsonNode root) {
        Map<Integer, Set<Integer>> seriesByTvdb = new HashMap<>();
        for (JsonNode entry : root) {
            Integer tvdb = positive(entry.path("tvdb_id"));
            Integer tv = positive(entry.path("themoviedb_id").path("tv"));
            if (tvdb != null && tv != null) seriesByTvdb.computeIfAbsent(tvdb, k -> new LinkedHashSet<>()).add(tv);
        }
        Set<AnimeSeriesMovie> movies = new LinkedHashSet<>();
        for (JsonNode entry : root) {
            Set<Integer> series = seriesByTvdb.getOrDefault(positive(entry.path("tvdb_id")), Set.of());
            for (JsonNode node : entry.path("themoviedb_id").path("movie")) {
                Integer movie = positive(node);
                if (movie != null) series.forEach(tv -> movies.add(new AnimeSeriesMovie(tv, movie)));
            }
        }
        return List.copyOf(movies);
    }

    /** The entry's slice, or null when it has no TMDB series, no season from 1 on, or a malformed field. */
    private static AnimeSeasonSlice slice(JsonNode entry) {
        if (entry == null || !entry.isObject()) return null;
        Integer anidb = positive(entry.path("anidb_id"));
        Integer tv = positive(entry.path("themoviedb_id").path("tv"));
        Integer season = positive(entry.path("season").path("tmdb"));
        if (anidb == null || tv == null || season == null) return null;
        JsonNode offset = entry.path("episode_offset").path("tmdb");
        int episodeOffset = 0;
        if (!offset.isMissingNode() && !offset.isNull()) {
            if (!offset.isInt() || offset.intValue() < 0) return null;
            episodeOffset = offset.intValue();
        }
        return new AnimeSeasonSlice(anidb.toString(), tv, season, episodeOffset, positive(entry.path("season").path("tvdb")));
    }

    private static Integer positive(JsonNode node) {
        return node.isInt() && node.intValue() > 0 ? node.intValue() : null;
    }
}
