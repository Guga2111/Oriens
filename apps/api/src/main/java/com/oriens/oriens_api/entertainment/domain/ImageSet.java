package com.oriens.oriens_api.entertainment.domain;

/** Ready-to-use image URLs: cover (2:3, cards), coverLarge (2:3, detail) and banner (16:9). Any of them may be null. */
public record ImageSet(String cover, String coverLarge, String banner) {
    public static final ImageSet NONE = new ImageSet(null, null, null);
}
