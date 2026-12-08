package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;

/** Season structure of a series or anime: episodes in total, episodes already aired and the next air date. */
public record SeasonInfo(int number, Integer episodeCount, Integer releasedCount, LocalDate nextEpisodeDate) {}
