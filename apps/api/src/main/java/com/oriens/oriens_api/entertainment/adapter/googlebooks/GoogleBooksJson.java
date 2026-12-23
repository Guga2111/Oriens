package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import java.util.List;

/** Google Books response shapes (camelCase, as the API sends them). They never leave this package. */
final class GoogleBooksJson {
    private GoogleBooksJson() {}

    /** A search page; {@code items} is absent when nothing matches. */
    record Volumes(List<Volume> items) {}

    /** One volume, which Oriens treats as one edition. */
    record Volume(String id, VolumeInfo volumeInfo, SaleInfo saleInfo, AccessInfo accessInfo) {}

    /** {@code publishedDate} is {@code yyyy}, {@code yyyy-MM} or {@code yyyy-MM-dd}; {@code description} may hold HTML. */
    record VolumeInfo(String title, String subtitle, List<String> authors, String publisher, String publishedDate, String description,
                      List<Identifier> industryIdentifiers, Integer pageCount, List<String> categories,
                      ImageLinks imageLinks, String infoLink, String canonicalVolumeLink) {}

    /** {@code saleability} is FOR_SALE, FREE, FOR_PREORDER or NOT_FOR_SALE. The request asks for Brazil with {@code country=BR}. */
    record SaleInfo(String saleability, String buyLink) {}

    /** {@code viewability} is PARTIAL, ALL_PAGES, NO_PAGES or UNKNOWN. The request asks for Brazil with {@code country=BR}. */
    record AccessInfo(String viewability, Format epub, Format pdf, String webReaderLink) {}

    record Format(Boolean isAvailable) {}

    /** {@code type} is ISBN_13, ISBN_10 or OTHER. */
    record Identifier(String type, String identifier) {}

    /** Search results carry only the thumbnails; the volume detail adds the larger sizes. */
    record ImageLinks(String smallThumbnail, String thumbnail, String small, String medium, String large) {}
}
