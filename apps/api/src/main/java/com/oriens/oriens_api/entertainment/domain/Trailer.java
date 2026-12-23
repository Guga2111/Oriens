package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.regex.Pattern;

/** A trailer or teaser by the source's title, and its YouTube page: a fixed HTTPS address plus a video id. */
@Schema(name = "EntertainmentTrailer")
public record Trailer(String title, String url) {
    private static final String PAGE = "https://www.youtube.com/watch?v=";
    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");

    public static Trailer onYouTube(String title, String videoId) {
        return new Trailer(title, PAGE + videoId);
    }

    /** Whether {@code url} is exactly the YouTube page of one video. */
    public static boolean plays(String url) {
        return url != null && url.startsWith(PAGE) && VIDEO_ID.matcher(url.substring(PAGE.length())).matches();
    }
}
