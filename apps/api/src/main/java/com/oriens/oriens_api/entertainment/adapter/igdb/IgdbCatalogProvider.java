package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.adapter.igdb.IgdbJson.*;
import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.*;
import org.springframework.http.HttpHeaders;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Games from IGDB (Apicalypse queries over POST), behind the Twitch app token and IGDB's 4/s and 8-open limits.
 * External ids are the IGDB game ids. Dates are Unix timestamps read in UTC; the aggregated (critics) rating goes
 * from 0–100 to the 0–10 scale. A 429, an error status, a limit wait past 3 s or a network failure is a
 * {@link CatalogSourceException}, never retried here.
 */
public class IgdbCatalogProvider implements CatalogProvider {
    public static final String ID = "igdb";
    static final String IMAGES = "https://images.igdb.com/igdb/image/upload/";
    static final int SEARCH_LIMIT = 20;
    static final int RELEASES_LIMIT = 20;
    /** IGDB answers at most 500 rows per query. */
    static final int ROWS_MAX = 500;
    /** IGDB's popularity type 1: visits to the game's IGDB page. */
    static final int POPULARITY_VISITS = 1;
    private static final String FIELDS = "fields name,summary,first_release_date,cover.image_id,screenshots.image_id,"
        + "artworks.image_id,genres.name,platforms.name,aggregated_rating,aggregated_rating_count;";
    private static final Pattern GAME_ID = Pattern.compile("[1-9][0-9]{0,17}");
    private static final Pattern IMAGE_ID = Pattern.compile("[a-z0-9]{1,40}");
    /** Characters that could close or escape the quoted Apicalypse search term. */
    private static final Pattern UNQUOTABLE = Pattern.compile("[\"\\\\\\p{Cntrl}]");
    private static final JsonMapper JSON = JsonMapper.builder()
        .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    private final RestClient http;
    private final IgdbToken token;
    private final IgdbRateLimit limit;

    IgdbCatalogProvider(RestClient http, IgdbToken token, IgdbRateLimit limit) {
        this.http = http;
        this.token = token;
        this.limit = limit;
    }

    @Override
    public String id() {
        return ID;
    }

    /** Main games only (no editions or ports listed apart), in IGDB's relevance order. */
    @Override
    public List<CatalogItem> search(String query, Set<MediaType> types) {
        if (!types.contains(MediaType.GAME) || query == null) return List.of();
        String term = UNQUOTABLE.matcher(query).replaceAll(" ").strip().replaceAll("\\s+", " ");
        if (term.isEmpty()) return List.of();
        return post("games", "search \"" + term + "\"; " + FIELDS + " where version_parent = null; limit " + SEARCH_LIMIT + ";",
            Game[].class).stream().map(IgdbCatalogProvider::item).filter(Objects::nonNull).toList();
    }

    @Override
    public Optional<CatalogItem> details(ExternalRef ref) {
        if (ref == null || !ID.equals(ref.provider()) || ref.externalId() == null || !GAME_ID.matcher(ref.externalId()).matches())
            return Optional.empty();
        return post("games", FIELDS + " where id = " + ref.externalId() + "; limit 1;", Game[].class).stream()
            .map(IgdbCatalogProvider::item).filter(Objects::nonNull).findFirst();
    }

    @Override
    public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
        return List.of();
    }

    /**
     * The most visited games with a release dated in the period, each once on its first date there. The release dates
     * of the period come first, then the popularity of their games; a game without popularity ranks last.
     */
    @Override
    public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) {
        if (!types.contains(MediaType.GAME) || from == null || to == null || to.isBefore(from)) return List.of();
        long start = from.atStartOfDay(ZoneOffset.UTC).toEpochSecond();
        long end = to.plusDays(1).atStartOfDay(ZoneOffset.UTC).toEpochSecond();
        Map<Long, ReleaseInfo> firsts = new LinkedHashMap<>();
        for (ReleaseDate r : post("release_dates", "fields date,game.name,game.cover.image_id; where date >= " + start
            + " & date < " + end + " & game.version_parent = null; sort date asc; limit " + ROWS_MAX + ";", ReleaseDate[].class)) {
            Game game = r.game();
            LocalDate date = date(r.date());
            if (game == null || game.id() == null || game.id() <= 0 || blank(game.name()) || date == null
                || date.isBefore(from) || date.isAfter(to)) continue;
            firsts.merge(game.id(), new ReleaseInfo(ref(game.id()), MediaType.GAME, game.name(), images(game), date, null, null),
                (a, b) -> a.date().isAfter(b.date()) ? b : a);
        }
        if (firsts.isEmpty()) return List.of();
        String ids = firsts.keySet().stream().map(String::valueOf).collect(Collectors.joining(","));
        Map<Long, Double> visits = post("popularity_primitives", "fields game_id,value; where game_id = (" + ids
            + ") & popularity_type = " + POPULARITY_VISITS + "; limit " + ROWS_MAX + ";", Popularity[].class).stream()
            .filter(p -> p.gameId() != null && p.value() != null)
            .collect(Collectors.toMap(Popularity::gameId, Popularity::value, Math::max));
        Comparator<Map.Entry<Long, ReleaseInfo>> byVisits =
            Comparator.comparingDouble(e -> -visits.getOrDefault(e.getKey(), Double.NEGATIVE_INFINITY));
        return firsts.entrySet().stream()
            .sorted(byVisits.thenComparing(e -> e.getValue().date()).thenComparing(Map.Entry::getKey))
            .limit(RELEASES_LIMIT).map(Map.Entry::getValue).toList();
    }

    /** A game as an Oriens item, or null without id or name. */
    private static CatalogItem item(Game g) {
        if (g == null || g.id() == null || g.id() <= 0 || blank(g.name())) return null;
        LocalDate released = date(g.firstReleaseDate());
        return new CatalogItem(ref(g.id()), MediaType.GAME, g.name(), null, g.summary(), released,
            released == null ? null : released.getYear(), images(g), names(g.genres()),
            rating(g.aggregatedRating(), g.aggregatedRatingCount()), null, List.of(), names(g.platforms()),
            null, null, null, false, null, List.of());
    }

    private static ExternalRef ref(long id) {
        return new ExternalRef(ID, String.valueOf(id));
    }

    /** Cover t_cover_big for cards, t_cover_big_2x for the detail and a screenshot (else artwork) t_screenshot_big. */
    static ImageSet images(Game g) {
        String cover = g.cover() == null ? null : g.cover().imageId();
        String banner = firstImage(g.screenshots());
        if (banner == null) banner = firstImage(g.artworks());
        return new ImageSet(image("t_cover_big", cover), image("t_cover_big_2x", cover), image("t_screenshot_big", banner));
    }

    private static String firstImage(List<Image> images) {
        return images == null ? null : images.stream().filter(Objects::nonNull).map(Image::imageId)
            .filter(id -> id != null && IMAGE_ID.matcher(id).matches()).findFirst().orElse(null);
    }

    private static String image(String size, String imageId) {
        return imageId != null && IMAGE_ID.matcher(imageId).matches() ? IMAGES + size + "/" + imageId + ".jpg" : null;
    }

    /**
     * POST of one Apicalypse query to the fixed IGDB base URL, inside the rate limit, with the current Twitch token.
     * A 401 discards the token for the next call; any failure is a {@link CatalogSourceException} whose message names
     * only the status or the failure type.
     */
    private <T> List<T> post(String endpoint, String query, Class<T[]> type) {
        String bearer = token.current();
        String body;
        try {
            body = limit.call(() -> http.post().uri("/" + endpoint)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bearer)
                .contentType(org.springframework.http.MediaType.TEXT_PLAIN).body(query)
                .exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status == 401) token.discard(bearer);
                    if (status == 429) throw new CatalogSourceException("IGDB rate limit (429)");
                    if (status < 200 || status > 299) throw new CatalogSourceException("IGDB status " + status);
                    return response.bodyTo(String.class);
                }));
        } catch (CatalogSourceException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new CatalogSourceException("IGDB request failed: " + e.getClass().getSimpleName());
        }
        if (body == null || body.isBlank()) return List.of();
        T[] rows = read(body, type);
        return rows == null ? List.of() : Arrays.stream(rows).filter(Objects::nonNull).toList();
    }

    static <T> T read(String body, Class<T> type) {
        try {
            return JSON.readValue(body, type);
        } catch (RuntimeException e) {
            throw new CatalogSourceException("IGDB response unreadable: " + e.getClass().getSimpleName());
        }
    }

    private static List<String> names(List<Named> named) {
        return named == null ? List.of()
            : named.stream().filter(n -> n != null && !blank(n.name())).map(Named::name).toList();
    }

    /** No critic reviews is no rating. */
    private static BigDecimal rating(Double aggregated, Integer count) {
        if (aggregated == null || count == null || count <= 0 || aggregated < 0 || aggregated > 100) return null;
        return BigDecimal.valueOf(aggregated).divide(BigDecimal.TEN).setScale(2, RoundingMode.HALF_UP);
    }

    private static LocalDate date(Long epochSeconds) {
        if (epochSeconds == null) return null;
        try {
            return Instant.ofEpochSecond(epochSeconds).atZone(ZoneOffset.UTC).toLocalDate();
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
