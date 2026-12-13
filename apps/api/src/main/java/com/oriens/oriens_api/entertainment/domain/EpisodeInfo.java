package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;

/**
 * One episode, identified by (season, number) relative to the Oriens item, never by the provider's episode id. An
 * episode without an air date is not released; one without a runtime adds no watched time.
 */
public record EpisodeInfo(int season, int number, String title, LocalDate airDate, Integer runtimeMinutes) {
    public boolean releasedBy(LocalDate today) {
        return airDate != null && !airDate.isAfter(today);
    }
}
