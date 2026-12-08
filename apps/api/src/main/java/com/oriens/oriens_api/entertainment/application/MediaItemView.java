package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** The canonical item and its snapshot, as resolved from a source. */
public record MediaItemView(
    Long id, ExternalRef ref, MediaType type, String title, String originalTitle, String description,
    LocalDate releaseDate, Integer releaseYear, ImageSet images, List<String> genres, BigDecimal externalRating,
    Integer runtimeMinutes, List<SeasonInfo> seasons, List<String> platforms, Integer pageCount, String isbn,
    String edition, Instant fetchedAt
) {
    static MediaItemView of(MediaItem item, ExternalRef ref) {
        return new MediaItemView(item.getId(), ref, item.getType(), item.getTitle(), item.getOriginalTitle(),
            item.getDescription(), item.getReleaseDate(), item.getReleaseYear(), item.images(), item.getGenres(),
            item.getExternalRating(), item.getRuntimeMinutes(), item.getSeasons(), item.getPlatforms(),
            item.getPageCount(), item.getIsbn(), item.getEdition(), item.getFetchedAt());
    }
}
