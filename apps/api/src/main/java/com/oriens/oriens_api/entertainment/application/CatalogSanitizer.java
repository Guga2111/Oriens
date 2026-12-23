package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.BookOffer;
import com.oriens.oriens_api.entertainment.domain.BookOffer.Saleability;
import com.oriens.oriens_api.entertainment.domain.CatalogItem;
import com.oriens.oriens_api.entertainment.domain.EpisodeInfo;
import com.oriens.oriens_api.entertainment.domain.GameStore;
import com.oriens.oriens_api.entertainment.domain.ImageSet;
import com.oriens.oriens_api.entertainment.domain.RelatedContent;
import com.oriens.oriens_api.entertainment.domain.RelatedWork;
import com.oriens.oriens_api.entertainment.domain.ReleaseInfo;
import com.oriens.oriens_api.entertainment.domain.SeasonInfo;
import com.oriens.oriens_api.entertainment.domain.StoreLink;
import com.oriens.oriens_api.entertainment.domain.TimeToBeat;
import com.oriens.oriens_api.entertainment.domain.Trailer;
import com.oriens.oriens_api.entertainment.domain.WatchOffer;
import com.oriens.oriens_api.entertainment.domain.WatchOptions;
import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Applied to every item an adapter returns, before it reaches a client or the snapshot: image URLs outside the
 * HTTPS host allowlist become absent, source HTML becomes plain text and values are bounded to the snapshot columns.
 */
public final class CatalogSanitizer {
    static final Set<String> IMAGE_HOSTS = Set.of(
        "image.tmdb.org", "images.igdb.com", "books.google.com", "books.googleusercontent.com");
    /** Hosts of the source pages an item may link to. */
    static final Set<String> PAGE_HOSTS = Set.of("books.google.com");
    /** Hosts of the pages that list where to watch a title. */
    static final Set<String> WATCH_HOSTS = Set.of("www.themoviedb.org");
    private static final int URL_MAX = 2048;
    static final int NAME_MAX = 200;
    static final int NAMES_MAX = 20;
    /** Source text is bounded before any pattern runs, so hostile markup cannot make the regexes expensive. */
    static final int TEXT_MAX = 20_000;
    private static final Pattern HIDDEN = Pattern.compile("(?is)<(script|style)\\b[^>]*>.*?</\\1\\s*>");
    private static final Pattern BREAK = Pattern.compile("(?i)<br\\s*/?>|</(p|div|li|h[1-6])\\s*>");
    private static final Pattern TAG = Pattern.compile("<[^>]*>");
    private static final Pattern CONTROL = Pattern.compile("[\\p{Cc}&&[^\\n]]");

    private CatalogSanitizer() {}

    public static CatalogItem item(CatalogItem item) {
        return new CatalogItem(item.ref(), item.type(), clip(text(item.title()), 500), clip(text(item.originalTitle()), 500),
            text(item.description()), item.releaseDate(), item.releaseYear(), images(item.images()),
            labels(item.genres()), rating(item.externalRating()), nonNegative(item.runtimeMinutes()),
            seasons(item.seasons()), labels(item.platforms()), nonNegative(item.pageCount()),
            clip(text(item.isbn()), 20), clip(text(item.edition()), 200), item.inProduction(),
            url(item.sourceUrl(), PAGE_HOSTS), names(item.authors()), stores(item.stores()),
            timeToBeat(item.timeToBeat()), bookOffer(item.bookOffer()));
    }

    /**
     * The buy link stays only for an offered book and on a page that sells it, the reader only when there is something
     * to read; both are safe HTTPS pages or nothing.
     */
    private static BookOffer bookOffer(BookOffer offer) {
        boolean offered = offer.saleability() != null && offer.saleability() != Saleability.NOT_FOR_SALE;
        String buy = offered && BookOffer.sells(offer.buyUrl()) ? url(offer.buyUrl(), Set.of(BookOffer.HOST)) : null;
        String reader = offer.viewability() != null && BookOffer.reads(offer.readerUrl())
            ? url(offer.readerUrl(), Set.of(BookOffer.HOST)) : null;
        return new BookOffer(offer.saleability(), buy, offer.viewability(), reader, offer.formats());
    }

    /** One link per store, the first the source gives that is a safe HTTPS page of that store, in the stores' order. */
    private static List<StoreLink> stores(List<StoreLink> links) {
        Map<GameStore, StoreLink> kept = new EnumMap<>(GameStore.class);
        for (StoreLink link : links) {
            boolean ofStore = GameStore.of(link.url()).filter(link.store()::equals).isPresent();
            if (ofStore && url(link.url(), link.store().hosts()) != null) kept.putIfAbsent(link.store(), link);
        }
        return List.copyOf(kept.values());
    }

    private static TimeToBeat timeToBeat(TimeToBeat time) {
        return time == null ? null : new TimeToBeat(positive(time.mainStoryMinutes()), positive(time.completionMinutes()));
    }

    private static Integer positive(Integer value) {
        return value == null || value <= 0 ? null : value;
    }

    /** An episode with its title as plain text, bounded, and a runtime that is never negative. */
    public static EpisodeInfo episode(EpisodeInfo episode) {
        return new EpisodeInfo(episode.season(), episode.number(), clip(text(episode.title()), NAME_MAX), episode.airDate(),
            nonNegative(episode.runtimeMinutes()));
    }

    /** Service names as plain text, bounded; a kind left without names is dropped and a link off the allowlist is none. */
    static WatchOptions watch(WatchOptions options) {
        return new WatchOptions(url(options.url(), WATCH_HOSTS), options.offers().stream()
            .map(offer -> new WatchOffer(offer.kind(), names(offer.providers())))
            .filter(offer -> !offer.providers().isEmpty()).toList());
    }

    /** Works without a title are dropped; a trailer keeps a plain title and only the exact page of a YouTube video. */
    static RelatedContent related(RelatedContent content) {
        return new RelatedContent(
            content.works().stream().map(work -> new RelatedWork(work.relation(), item(work.item())))
                .filter(work -> work.item().title() != null).toList(),
            content.trailers().stream().filter(trailer -> Trailer.plays(trailer.url()))
                .map(trailer -> new Trailer(clip(text(trailer.title()), NAME_MAX), trailer.url()))
                .filter(trailer -> trailer.title() != null).toList());
    }

    static ReleaseInfo release(ReleaseInfo release) {
        return new ReleaseInfo(release.ref(), release.type(), clip(text(release.title()), 500),
            release.images() == null ? ImageSet.NONE : images(release.images()), release.date(), release.season(), release.episode());
    }

    public static ImageSet images(ImageSet images) {
        return new ImageSet(image(images.cover()), image(images.coverLarge()), image(images.banner()));
    }

    /** An HTTPS URL on an allowed host, without credentials or a custom port; anything else is no image. */
    static String image(String url) {
        return url(url, IMAGE_HOSTS);
    }

    private static String url(String url, Set<String> hosts) {
        if (url == null || url.length() > URL_MAX) return null;
        try {
            URI uri = new URI(url);
            boolean allowed = "https".equals(uri.getScheme()) && uri.getHost() != null
                && hosts.contains(uri.getHost()) && uri.getRawUserInfo() == null
                && (uri.getPort() == -1 || uri.getPort() == 443);
            return allowed ? url : null;
        } catch (URISyntaxException e) {
            return null;
        }
    }

    /** Source HTML reduced to plain text: tags dropped, entities decoded, blank lines and spaces collapsed. */
    static String text(String html) {
        if (html == null) return null;
        String text = HIDDEN.matcher(clip(html, TEXT_MAX)).replaceAll(" ");
        text = BREAK.matcher(text).replaceAll("\n");
        text = TAG.matcher(text).replaceAll(" ");
        text = HtmlUtils.htmlUnescape(text);
        text = CONTROL.matcher(text).replaceAll(" ");
        text = text.replaceAll("[ \\t\\x0B\\f\\u00A0]+", " ").replaceAll(" *\\n *", "\n").replaceAll("\\n{3,}", "\n\n").strip();
        return text.isEmpty() ? null : text;
    }

    private static String clip(String value, int max) {
        if (value == null || value.length() <= max) return value;
        return value.substring(0, Character.isHighSurrogate(value.charAt(max - 1)) ? max - 1 : max);
    }

    private static List<String> labels(List<String> values) {
        return values.stream().map(CatalogSanitizer::text).filter(Objects::nonNull).map(v -> clip(v, 100)).distinct().limit(30).toList();
    }

    /** Names as plain text, trimmed and bounded, in the source's order; blanks and repeats are dropped. */
    private static List<String> names(List<String> values) {
        return values.stream().map(CatalogSanitizer::text).filter(Objects::nonNull).map(v -> clip(v, NAME_MAX))
            .distinct().limit(NAMES_MAX).toList();
    }

    private static BigDecimal rating(BigDecimal value) {
        if (value == null || value.signum() < 0 || value.compareTo(BigDecimal.TEN) > 0) return null;
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private static Integer nonNegative(Integer value) {
        return value == null || value < 0 ? null : value;
    }

    private static List<SeasonInfo> seasons(List<SeasonInfo> seasons) {
        return seasons.stream().filter(s -> s.number() >= 0).limit(200).toList();
    }
}
