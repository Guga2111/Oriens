package com.oriens.oriens_api.entertainment.domain;

import java.util.Comparator;

/** An episode by (season, number) relative to the Oriens item; season 0 holds the specials. */
public record EpisodeRef(int season, int episode) implements Comparable<EpisodeRef> {
    private static final Comparator<EpisodeRef> ORDER = Comparator.comparingInt(EpisodeRef::season).thenComparingInt(EpisodeRef::episode);

    @Override public int compareTo(EpisodeRef other) { return ORDER.compare(this, other); }
}
