package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;

/** One episode, identified by (season, number) relative to the Oriens item, never by the provider's episode id. */
public record EpisodeInfo(int season, int number, String title, LocalDate airDate, Integer runtimeMinutes) {}
