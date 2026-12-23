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
 * {@code stores} are a game's pages at the digital stores; {@code timeToBeat} is {@link TimeToBeat#NONE} when the source
 * has none and null when it could not tell this time, so the snapshot keeps the one it has. {@code bookOffer} is where
 * a book can be bought and read, {@link BookOffer#NONE} for every other type.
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
    List<String> authors,
    List<StoreLink> stores,
    TimeToBeat timeToBeat,
    BookOffer bookOffer
) {
    public CatalogItem {
        images = images == null ? ImageSet.NONE : images;
        genres = genres == null ? List.of() : List.copyOf(genres);
        seasons = seasons == null ? List.of() : List.copyOf(seasons);
        platforms = platforms == null ? List.of() : List.copyOf(platforms);
        authors = authors == null ? List.of() : List.copyOf(authors);
        stores = stores == null ? List.of() : List.copyOf(stores);
        bookOffer = bookOffer == null ? BookOffer.NONE : bookOffer;
    }

    /** An item with only what every source delivers: no stores, time to beat or book offer. */
    public CatalogItem(ExternalRef ref, MediaType type, String title, String originalTitle, String description,
                       LocalDate releaseDate, Integer releaseYear, ImageSet images, List<String> genres,
                       BigDecimal externalRating, Integer runtimeMinutes, List<SeasonInfo> seasons, List<String> platforms,
                       Integer pageCount, String isbn, String edition, boolean inProduction, String sourceUrl,
                       List<String> authors) {
        this(ref, type, title, originalTitle, description, releaseDate, releaseYear, images, genres, externalRating,
            runtimeMinutes, seasons, platforms, pageCount, isbn, edition, inProduction, sourceUrl, authors, List.of(),
            TimeToBeat.NONE, BookOffer.NONE);
    }

    /** This item with what only the details of a game carry. */
    public CatalogItem withGameDetails(List<StoreLink> stores, TimeToBeat timeToBeat) {
        return new CatalogItem(ref, type, title, originalTitle, description, releaseDate, releaseYear, images, genres,
            externalRating, runtimeMinutes, seasons, platforms, pageCount, isbn, edition, inProduction, sourceUrl, authors,
            stores, timeToBeat, bookOffer);
    }

    /** This book with where it can be bought and read. */
    public CatalogItem withBookOffer(BookOffer bookOffer) {
        return new CatalogItem(ref, type, title, originalTitle, description, releaseDate, releaseYear, images, genres,
            externalRating, runtimeMinutes, seasons, platforms, pageCount, isbn, edition, inProduction, sourceUrl, authors,
            stores, timeToBeat, bookOffer);
    }
}
