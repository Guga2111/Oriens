package com.oriens.oriens_api.entertainment.adapter.igdb;

import java.util.List;

/** IGDB and Twitch response shapes, read with snake_case names. They never leave this package. */
final class IgdbJson {
    private IgdbJson() {}

    /** Twitch client credentials grant; {@code expiresIn} is in seconds. */
    record Grant(String accessToken, Long expiresIn) {}

    /** A game; {@code firstReleaseDate} is a Unix timestamp in seconds and {@code aggregatedRating} is 0–100. */
    record Game(Long id, String name, String summary, Long firstReleaseDate, Image cover, List<Image> screenshots,
                List<Image> artworks, List<Named> genres, List<Named> platforms, Double aggregatedRating,
                Integer aggregatedRatingCount) {}

    record Image(String imageId) {}

    record Named(String name) {}

    /** One platform's release of a game; {@code date} is a Unix timestamp in seconds. */
    record ReleaseDate(Long date, Game game) {}

    record Popularity(Long gameId, Double value) {}
}
