package com.oriens.oriens_api.entertainment.application;

/**
 * Orderings of Minha lista. Each one maps to a fixed JPQL expression over the entry {@code e}, its item {@code m} and
 * its latest cycle {@code c}; nothing the client sends reaches the query text.
 */
public enum LibrarySort {
    ACTIVITY("e.lastActivityAt"),
    ADDED("e.createdAt"),
    TITLE("lower(m.title)"),
    RELEASE("m.releaseDate"),
    RATING("c.rating"),
    /** Google Books rates from 0 to 5; doubled to share the 0–10 scale of TMDB and IGDB. */
    EXTERNAL_RATING("case when m.type = com.oriens.oriens_api.entertainment.domain.MediaType.BOOK"
        + " then m.externalRating * 2 else m.externalRating end"),
    /**
     * Progress only compares items of the same type, so the type leads: episodes watched, minutes played, the share of
     * pages read or whether the movie was watched.
     */
    PROGRESS("case m.type"
        + " when com.oriens.oriens_api.entertainment.domain.MediaType.BOOK then c.currentPage * 1.0 / nullif(c.totalPages, 0)"
        + " when com.oriens.oriens_api.entertainment.domain.MediaType.GAME then c.minutesPlayed * 1.0"
        + " when com.oriens.oriens_api.entertainment.domain.MediaType.MOVIE then case when c.watched = true then 1.0 else 0.0 end"
        + " else c.watchedEpisodes * 1.0 end");

    final String expression;

    LibrarySort(String expression) {
        this.expression = expression;
    }
}
