package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import com.oriens.oriens_api.entertainment.adapter.googlebooks.GoogleBooksJson.*;
import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverPage;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entertainment.domain.BookOffer.EbookFormat;
import com.oriens.oriens_api.entertainment.domain.BookOffer.Saleability;
import com.oriens.oriens_api.entertainment.domain.BookOffer.Viewability;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Books from Google Books, each volume one edition: its id is the external id. Results keep Google's order, as its
 * branding terms require, and each one links to its Google Books page. Google Books has no releases or trending
 * books: a book reaches the releases only by a future publication date in its snapshot (#149). A 429, an error status
 * or a network failure is a {@link CatalogSourceException}, never retried here.
 */
public class GoogleBooksCatalogProvider implements CatalogProvider {
    public static final String ID = "googlebooks";
    /** The largest page Google Books serves. */
    static final int SEARCH_LIMIT = 40;
    static final int DISCOVER_LIMIT = 20;
    /** The Google Books category behind each Oriens genre, for the {@code subject:} keyword. */
    private static final Map<MediaGenre, String> SUBJECTS = subjects();
    static final String PAGE = "https://books.google.com/books?id=";
    /** Geographically restricted operations need a country, and Oriens serves Brazil. */
    private static final String COUNTRY = "BR";
    private static final Pattern VOLUME_ID = Pattern.compile("[A-Za-z0-9_-]{1,40}");
    private static final Pattern ISBN = Pattern.compile("[0-9]{9}[0-9X]|[0-9]{13}");
    private static final Pattern PUBLISHED = Pattern.compile("([0-9]{4})(-[0-9]{2}(-[0-9]{2})?)?");
    private static final Set<String> IMAGE_HOSTS = Set.of("books.google.com", "books.googleusercontent.com");
    /** Google's page-curl decoration, which a 2:3 card would show as a folded corner. */
    private static final Pattern EDGE_CURL = Pattern.compile("&edge=curl(?=&|$)");
    private static final JsonMapper JSON = JsonMapper.builder()
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    private final RestClient http;

    GoogleBooksCatalogProvider(RestClient http) {
        this.http = http;
    }

    @Override
    public String id() {
        return ID;
    }

    /** Up to 40 books, in Google's order; a volume repeated on the page is kept at its first place. */
    @Override
    public List<CatalogItem> search(String query, Set<MediaType> types) {
        if (!types.contains(MediaType.BOOK) || query == null || query.isBlank()) return List.of();
        Volumes page = get("/volumes?q={q}&maxResults={max}&printType=books&country={country}",
            Map.of("q", query.strip(), "max", SEARCH_LIMIT, "country", COUNTRY), Volumes.class).orElse(null);
        if (page == null || page.items() == null) return List.of();
        Set<String> seen = new HashSet<>();
        return page.items().stream().map(GoogleBooksCatalogProvider::item)
            .filter(i -> i != null && seen.add(i.ref().externalId())).toList();
    }

    @Override
    public Optional<CatalogItem> details(ExternalRef ref) {
        if (ref == null || !ID.equals(ref.provider()) || ref.externalId() == null || !VOLUME_ID.matcher(ref.externalId()).matches())
            return Optional.empty();
        return get("/volumes/{id}?country={country}", Map.of("id", ref.externalId(), "country", COUNTRY), Volume.class)
            .map(GoogleBooksCatalogProvider::item);
    }

    @Override
    public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
        return List.of();
    }

    /** Google Books has no release or popularity endpoint. */
    @Override
    public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) {
        return List.of();
    }

    /**
     * Google Books discovers by one subject and orders by relevance or by newest only: no rating, runtime, date or
     * direction, and its order is kept as it comes.
     */
    @Override
    public Optional<DiscoverCapabilities> discovery(MediaType type) {
        if (type != MediaType.BOOK) return Optional.empty();
        return Optional.of(new DiscoverCapabilities(DiscoverCapabilities.genres(SUBJECTS.keySet()), true, true, false, List.of(),
            List.of(), false, false, List.of(Order.RELEVANCE, Order.RELEASE), false));
    }

    /**
     * One page of books of one subject. The term is {@code subject:"<category>"} from this class's table, sent as an
     * encoded variable; a full page means Google may have more.
     */
    @Override
    public DiscoverPage discover(DiscoverQuery query) {
        String subject = query.genres().stream().map(SUBJECTS::get).filter(Objects::nonNull).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Book discovery needs a subject"));
        Volumes page = get("/volumes?q={q}&orderBy={order}&startIndex={start}&maxResults={max}&printType=books&country={country}",
            Map.of("q", "subject:\"" + subject + "\"", "order", query.order() == Order.RELEASE ? "newest" : "relevance",
                "start", (query.page() - 1) * DISCOVER_LIMIT, "max", DISCOVER_LIMIT, "country", COUNTRY), Volumes.class).orElse(null);
        if (page == null || page.items() == null) return new DiscoverPage(List.of(), false);
        Set<String> seen = new HashSet<>();
        List<CatalogItem> items = page.items().stream().map(GoogleBooksCatalogProvider::item)
            .filter(i -> i != null && seen.add(i.ref().externalId())).toList();
        return new DiscoverPage(items, page.items().size() >= DISCOVER_LIMIT);
    }

    private static Map<MediaGenre, String> subjects() {
        Map<MediaGenre, String> table = new EnumMap<>(MediaGenre.class);
        table.put(MediaGenre.FICTION, "Fiction");
        table.put(MediaGenre.FANTASY, "Fantasy");
        table.put(MediaGenre.SCIENCE_FICTION, "Science Fiction");
        table.put(MediaGenre.ROMANCE, "Romance");
        table.put(MediaGenre.MYSTERY, "Mystery");
        table.put(MediaGenre.HORROR, "Horror");
        table.put(MediaGenre.BIOGRAPHY, "Biography & Autobiography");
        table.put(MediaGenre.HISTORY, "History");
        table.put(MediaGenre.COMICS, "Comics & Graphic Novels");
        table.put(MediaGenre.POETRY, "Poetry");
        return Collections.unmodifiableMap(table);
    }

    /**
     * A volume as an Oriens edition, or null without id or title. The authors keep Google's order and the publisher
     * fills the edition; a missing or zero
     * page count stays empty, so the reading cycle's total is typed in by the reader.
     */
    private static CatalogItem item(Volume v) {
        if (v == null || v.id() == null || !VOLUME_ID.matcher(v.id()).matches()) return null;
        VolumeInfo info = v.volumeInfo();
        if (info == null || blank(info.title())) return null;
        String title = blank(info.subtitle()) ? info.title() : info.title() + ": " + info.subtitle();
        Matcher published = info.publishedDate() == null ? null : PUBLISHED.matcher(info.publishedDate().strip());
        boolean dated = published != null && published.matches();
        return new CatalogItem(new ExternalRef(ID, v.id()), MediaType.BOOK, title, null, info.description(),
            dated && published.group(3) != null ? date(published.group()) : null,
            dated ? Integer.valueOf(published.group(1)) : null, images(info.imageLinks()),
            present(info.categories()),
            null, null, List.of(), List.of(),
            info.pageCount() == null || info.pageCount() <= 0 ? null : info.pageCount(),
            isbn(info.industryIdentifiers()), blank(info.publisher()) ? null : info.publisher(), false, page(v.id(), info),
            present(info.authors())).withBookOffer(offer(v.saleInfo(), v.accessInfo()));
    }

    /** The volume's page as Google gives it, the canonical one first, else its address by id: always HTTPS on Google Books. */
    private static String page(String id, VolumeInfo info) {
        Pattern page = Pattern.compile("https://books\\.google\\.com/books(/about/[^/?#]+)?\\?([^#]*&)?id=" + Pattern.quote(id) + "(&[^#]*)?");
        return Stream.of(secure(info.canonicalVolumeLink()), secure(info.infoLink())).filter(Objects::nonNull)
            .filter(link -> page.matcher(link).matches()).findFirst().orElse(PAGE + id);
    }

    /** What Google says about buying and reading the edition; what it does not say, or an unknown value, stays absent. */
    private static BookOffer offer(SaleInfo sale, AccessInfo access) {
        SaleInfo s = sale == null ? new SaleInfo(null, null) : sale;
        AccessInfo a = access == null ? new AccessInfo(null, null, null, null) : access;
        List<EbookFormat> formats = new ArrayList<>(2);
        if (available(a.epub())) formats.add(EbookFormat.EPUB);
        if (available(a.pdf())) formats.add(EbookFormat.PDF);
        return new BookOffer(value(Saleability.values(), s.saleability()), secure(s.buyLink()),
            value(Viewability.values(), a.viewability()), secure(a.webReaderLink()), formats);
    }

    private static boolean available(Format format) {
        return format != null && Boolean.TRUE.equals(format.isAvailable());
    }

    private static <E extends Enum<E>> E value(E[] known, String name) {
        return Arrays.stream(known).filter(v -> v.name().equals(name)).findFirst().orElse(null);
    }

    /** {@code thumbnail} (else {@code small}) for cards and {@code medium} for the detail, else the card's cover. */
    static ImageSet images(ImageLinks links) {
        if (links == null) return ImageSet.NONE;
        String cover = image(links.thumbnail());
        if (cover == null) cover = image(links.small());
        String large = image(links.medium());
        return new ImageSet(cover, large == null ? cover : large, null);
    }

    /** Google may send its own addresses over plain HTTP: they move to HTTPS before any check of host and path. */
    private static String secure(String url) {
        return url != null && url.startsWith("http://") ? "https://" + url.substring("http://".length()) : url;
    }

    /** A cover on one of Google's image hosts, over HTTPS; anything else is no image. */
    private static String image(String url) {
        String secure = secure(url);
        if (secure == null || !secure.startsWith("https://")) return null;
        String rest = secure.substring("https://".length());
        int end = rest.indexOf('/');
        if (end < 0 || !IMAGE_HOSTS.contains(rest.substring(0, end))) return null;
        return EDGE_CURL.matcher(secure).replaceAll("");
    }

    /** ISBN-13 when present, else ISBN-10, without separators. */
    private static String isbn(List<Identifier> identifiers) {
        if (identifiers == null) return null;
        String isbn10 = null;
        for (Identifier id : identifiers) {
            if (id == null || id.identifier() == null) continue;
            String value = id.identifier().replace("-", "").strip();
            if (!ISBN.matcher(value).matches()) continue;
            if ("ISBN_13".equals(id.type()) && value.length() == 13) return value;
            if ("ISBN_10".equals(id.type()) && value.length() == 10 && isbn10 == null) isbn10 = value;
        }
        return isbn10;
    }

    /**
     * GET on the fixed Google Books base URL with encoded variables; the key goes in its header only. A 404 is empty;
     * any other failure is a {@link CatalogSourceException} whose message names only the status or the failure type.
     */
    private <T> Optional<T> get(String uri, Map<String, ?> variables, Class<T> type) {
        String body;
        try {
            body = http.get().uri(uri, variables).exchange((request, response) -> {
                int status = response.getStatusCode().value();
                if (status == 404) return null;
                if (status == 429) throw new CatalogSourceException("Google Books rate limit (429)");
                if (status < 200 || status > 299) throw new CatalogSourceException("Google Books status " + status);
                return response.bodyTo(String.class);
            });
        } catch (CatalogSourceException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new CatalogSourceException("Google Books request failed: " + e.getClass().getSimpleName());
        }
        if (body == null || body.isBlank()) return Optional.empty();
        try {
            return Optional.ofNullable(JSON.readValue(body, type));
        } catch (RuntimeException e) {
            throw new CatalogSourceException("Google Books response unreadable: " + e.getClass().getSimpleName());
        }
    }

    /** Google may send null entries, which an Oriens list does not hold. */
    private static List<String> present(List<String> values) {
        return values == null ? List.of() : values.stream().filter(Objects::nonNull).toList();
    }

    private static LocalDate date(String value) {
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
