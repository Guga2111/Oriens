package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;

/** A dated release: a movie, game or book, or one episode of a series or anime (season and episode set). */
public record ReleaseInfo(ExternalRef ref, MediaType type, String title, ImageSet images, LocalDate date,
                          Integer season, Integer episode) {}
