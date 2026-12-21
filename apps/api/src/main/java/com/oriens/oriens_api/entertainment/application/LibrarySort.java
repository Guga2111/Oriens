package com.oriens.oriens_api.entertainment.application;

/**
 * Orderings of Minha lista. Each one maps to a fixed JPQL expression over the entry {@code e}, its item {@code m}, its
 * latest cycle {@code c} and its latest rated cycle {@code rc}; nothing the client sends reaches the query text.
 */
public enum LibrarySort {
    ACTIVITY("e.lastActivityAt"),
    ADDED("e.createdAt"),
    TITLE("lower(m.title)"),
    RELEASE("m.releaseDate"),
    RATING("rc.rating"),
    /** The source's rating, kept on the 0–10 scale by the catalog sanitizer. */
    EXTERNAL_RATING("m.externalRating"),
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
