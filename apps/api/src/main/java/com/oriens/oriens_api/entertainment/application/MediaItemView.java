package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * The canonical item and its snapshot, as resolved from a source. {@code authors} are a book's authors in the source's
 * order (empty for other types); {@code sourceUrl} is the item's page at its source, or null. {@code stores} are a
 * game's pages at the digital stores and {@code timeToBeat} its average times, both empty for other types.
 * {@code bookOffer} is where a book can be bought and read at Google, empty for other types.
 */
public record MediaItemView(
    Long id, ExternalRef ref, MediaType type, String title, String originalTitle, String description,
    LocalDate releaseDate, Integer releaseYear, ImageSet images, List<String> genres, BigDecimal externalRating,
    Integer runtimeMinutes, List<SeasonInfo> seasons, List<String> platforms, Integer pageCount, String isbn,
    String edition, Instant fetchedAt, List<String> authors, String sourceUrl,
    List<StoreLink> stores, TimeToBeat timeToBeat, BookOffer bookOffer
) {
    static MediaItemView of(MediaItem item, ExternalRef ref) {
        return new MediaItemView(item.getId(), ref, item.getType(), item.getTitle(), item.getOriginalTitle(),
            item.getDescription(), item.getReleaseDate(), item.getReleaseYear(), item.images(), item.getGenres(),
            item.getExternalRating(), item.getRuntimeMinutes(), item.getSeasons(), item.getPlatforms(),
            item.getPageCount(), item.getIsbn(), item.getEdition(), item.getFetchedAt(), item.getAuthors(),
            item.getSourceUrl(), item.getStores(), item.timeToBeat(), item.bookOffer());
    }
}
