package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Shared snapshot of a catalog item (public data, no owner). Only the server writes it, from the source. */
@Entity
@Table(name = "media_item")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MediaItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private MediaType type;
    @Column(nullable = false, length = 500) private String title;
    @Column(length = 500) private String originalTitle;
    @Column(columnDefinition = "text") private String description;
    private LocalDate releaseDate;
    private Integer releaseYear;
    @Column(length = 2048) private String coverUrl;
    @Column(length = 2048) private String coverLargeUrl;
    @Column(length = 2048) private String bannerUrl;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<String> genres;
    @Column(precision = 4, scale = 2) private BigDecimal externalRating;
    private Integer runtimeMinutes;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<SeasonInfo> seasons;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<String> platforms;
    private Integer pageCount;
    @Column(length = 20) private String isbn;
    @Column(length = 200) private String edition;
    @Column(nullable = false) private boolean inProduction;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<String> authors;
    @Column(length = 2048) private String sourceUrl;
    private Integer mainStoryMinutes;
    private Integer completionMinutes;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<StoreLink> stores;
    @Enumerated(EnumType.STRING) @Column(length = 12) private BookOffer.Saleability saleability;
    @Column(length = 2048) private String buyUrl;
    @Enumerated(EnumType.STRING) @Column(length = 9) private BookOffer.Viewability viewability;
    @Column(length = 2048) private String readerUrl;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private List<BookOffer.EbookFormat> ebookFormats;
    @Column(nullable = false) private Instant fetchedAt;
    @Column(nullable = false) private Instant createdAt;

    public MediaItem(Instant createdAt) { this.createdAt = createdAt; }

    /** Replaces the whole snapshot with a sanitized source item; a time to beat the source could not tell stays as it was. */
    public void refresh(CatalogItem item, Instant fetchedAt) {
        type = item.type();
        title = item.title();
        originalTitle = item.originalTitle();
        description = item.description();
        releaseDate = item.releaseDate();
        releaseYear = item.releaseYear();
        coverUrl = item.images().cover();
        coverLargeUrl = item.images().coverLarge();
        bannerUrl = item.images().banner();
        genres = item.genres();
        externalRating = item.externalRating();
        runtimeMinutes = item.runtimeMinutes();
        seasons = item.seasons();
        platforms = item.platforms();
        pageCount = item.pageCount();
        isbn = item.isbn();
        edition = item.edition();
        inProduction = item.inProduction();
        authors = item.authors();
        sourceUrl = item.sourceUrl();
        stores = item.stores();
        if (item.timeToBeat() != null) {
            mainStoryMinutes = item.timeToBeat().mainStoryMinutes();
            completionMinutes = item.timeToBeat().completionMinutes();
        }
        saleability = item.bookOffer().saleability();
        buyUrl = item.bookOffer().buyUrl();
        viewability = item.bookOffer().viewability();
        readerUrl = item.bookOffer().readerUrl();
        ebookFormats = item.bookOffer().formats();
        this.fetchedAt = fetchedAt;
    }

    public ImageSet images() { return new ImageSet(coverUrl, coverLargeUrl, bannerUrl); }

    public TimeToBeat timeToBeat() { return new TimeToBeat(mainStoryMinutes, completionMinutes); }

    public BookOffer bookOffer() { return new BookOffer(saleability, buyUrl, viewability, readerUrl, ebookFormats); }
}
