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
                Integer aggregatedRatingCount, List<Page> externalGames, List<Page> websites) {}

    /** A page about the game elsewhere: its listing at another service or a website. */
    record Page(String url) {}

    /** Average times in seconds: {@code hastily} reaches the credits without extras, {@code completely} is 100%. */
    record GameTime(Long hastily, Long completely) {}

    record Image(String imageId) {}

    record Named(String name) {}

    /** One platform's release of a game; {@code date} is a Unix timestamp in seconds. */
    record ReleaseDate(Long date, Game game) {}

    record Popularity(Long gameId, Double value) {}
}
