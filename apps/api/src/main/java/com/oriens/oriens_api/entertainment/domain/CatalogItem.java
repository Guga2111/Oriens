package com.oriens.oriens_api.entertainment.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * A catalog item as the adapters deliver it, in Oriens types only. Search results fill the summary fields; details
 * fill the rest. {@code externalRating} uses a 0–10 scale; {@code runtimeMinutes} is the movie runtime or the
 * average episode runtime; {@code description} may still hold source HTML until CatalogSanitizer reduces it to text.
 * {@code inProduction} marks a series the source still produces, so more episodes are expected. {@code sourceUrl} is
 * the item's page at the source (the Google Books page of a book), for the link the source's terms require;
 * {@code authors} are the book's authors in the source's order. Sources without them leave the list empty.
 */
public record CatalogItem(
    ExternalRef ref,
    MediaType type,
    String title,
    String originalTitle,
    String description,
    LocalDate releaseDate,
    Integer releaseYear,
    ImageSet images,
    List<String> genres,
    BigDecimal externalRating,
    Integer runtimeMinutes,
    List<SeasonInfo> seasons,
    List<String> platforms,
    Integer pageCount,
    String isbn,
    String edition,
    boolean inProduction,
    String sourceUrl,
    List<String> authors
) {
    public CatalogItem {
        images = images == null ? ImageSet.NONE : images;
        genres = genres == null ? List.of() : List.copyOf(genres);
        seasons = seasons == null ? List.of() : List.copyOf(seasons);
        platforms = platforms == null ? List.of() : List.copyOf(platforms);
        authors = authors == null ? List.of() : List.copyOf(authors);
    }
}
