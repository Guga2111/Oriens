package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Where a book can be bought and read at Google, as Google Books answers a request for Brazil ({@code country=BR}).
 * Google documents availability by the server's IP, and the parameter's effect on it was never observed on the real API.
 * Anything the source does not say stays null or empty: {@code buyUrl} exists only when the edition is offered, {@code
 * viewability} only when some of it can be read online, and {@code readerUrl} is the page that opens it.
 */
@Schema(name = "EntertainmentBookOffer")
public record BookOffer(Saleability saleability, String buyUrl, Viewability viewability, String readerUrl,
                        List<EbookFormat> formats) {
    public static final BookOffer NONE = new BookOffer(null, null, null, null, List.of());

    /** The only host whose pages sell a book or open it to read; the path tells which one it is. */
    public static final String HOST = "play.google.com";
    private static final Pattern VOLUME = Pattern.compile("(.*&)?id=[\\w-]+(&.*)?");

    @Schema(name = "EntertainmentBookSaleability")
    public enum Saleability { FOR_SALE, FREE, FOR_PREORDER, NOT_FOR_SALE }

    /** How much of the book can be read online: a sample or every page. */
    @Schema(name = "EntertainmentBookViewability")
    public enum Viewability { PARTIAL, ALL_PAGES }

    @Schema(name = "EntertainmentEbookFormat")
    public enum EbookFormat { EPUB, PDF }

    public BookOffer {
        formats = formats == null ? List.of() : List.copyOf(formats);
    }

    /** A book's page at the Google Play store. CatalogSanitizer also checks the rest of the URL. */
    public static boolean sells(String url) {
        return volumePage(url, "/store/books/details");
    }

    /** The Google Play web reader opened on a book. */
    public static boolean reads(String url) {
        return volumePage(url, "/books/reader");
    }

    private static boolean volumePage(String url, String path) {
        if (url == null) return false;
        try {
            URI page = new URI(url);
            return HOST.equals(page.getHost()) && path.equals(page.getRawPath())
                && page.getRawQuery() != null && VOLUME.matcher(page.getRawQuery()).matches();
        } catch (URISyntaxException e) {
            return false;
        }
    }
}
