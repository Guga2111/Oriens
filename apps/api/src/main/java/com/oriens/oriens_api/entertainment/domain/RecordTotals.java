package com.oriens.oriens_api.entertainment.domain;

/**
 * Aggregates of a cycle's progress records: episodes outside the specials, minutes of game sessions, the highest
 * final page and the pages read across reading sessions, and whether the movie was watched.
 */
public record RecordTotals(int regularEpisodes, int minutes, int lastPage, int pagesRead, boolean watched) {}
