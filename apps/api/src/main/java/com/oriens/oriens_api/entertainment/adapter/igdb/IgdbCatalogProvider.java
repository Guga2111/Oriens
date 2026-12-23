package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.adapter.igdb.IgdbJson.*;
import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverPage;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Platform;
import com.oriens.oriens_api.entertainment.domain.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.util.stream.Stream;

/**
 * Games from IGDB (Apicalypse queries over POST), behind the Twitch app token and IGDB's 4/s and 8-open limits.
 * External ids are the IGDB game ids. Dates are Unix timestamps read in UTC; the aggregated (critics) rating goes
 * from 0–100 to the 0–10 scale. A 429, an error status, a limit wait past 3 s or a network failure is a
 * {@link CatalogSourceException}, never retried here.
 */
public class IgdbCatalogProvider implements CatalogProvider {
    private static final Logger log = LoggerFactory.getLogger(IgdbCatalogProvider.class);
    public static final String ID = "igdb";
    static final String IMAGES = "https://images.igdb.com/igdb/image/upload/";
    static final int SEARCH_LIMIT = 20;
    static final int RELEASES_LIMIT = 20;
    /** IGDB answers at most 500 rows per query. */
    static final int ROWS_MAX = 500;
    /** IGDB's popularity type 1: visits to the game's IGDB page. */
    static final int POPULARITY_VISITS = 1;
    static final int DISCOVER_LIMIT = 20;
    private static final List<Order> DISCOVER_ORDERS = List.of(Order.POPULARITY, Order.RATING, Order.RELEASE, Order.TITLE);
    /** IGDB's genre ids behind each Oriens genre, the same names MediaGenre reads from IGDB. */
    private static final Map<MediaGenre, List<Integer>> GENRES = genreTable();
    /** IGDB's platform ids. */
    private static final Map<Platform, Integer> PLATFORMS = Map.of(Platform.PC, 6, Platform.PLAYSTATION_5, 167,
        Platform.XBOX_SERIES, 169, Platform.NINTENDO_SWITCH_2, 508);
    private static final String FIELDS = "fields name,summary,first_release_date,cover.image_id,screenshots.image_id,"
        + "artworks.image_id,genres.name,platforms.name,aggregated_rating,aggregated_rating_count;";
    /** The details also bring the game's pages elsewhere. The page's host names the store: IGDB deprecated its category enums. */
    private static final String DETAIL_FIELDS = FIELDS.replace(";", ",external_games.url,websites.url;");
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
        return post("games", DETAIL_FIELDS + " where id = " + ref.externalId() + "; limit 1;", Game[].class).stream()
            .filter(g -> item(g) != null).findFirst()
            .map(g -> item(g).withGameDetails(stores(g), timeToBeat(g.id())));
    }

    /** Every page of the game at a known store: its listings at other services first, then its websites. */
    private static List<StoreLink> stores(Game g) {
        return Stream.of(g.externalGames(), g.websites()).filter(Objects::nonNull).flatMap(List::stream)
            .filter(Objects::nonNull).map(Page::url)
            .flatMap(url -> GameStore.of(url).map(store -> new StoreLink(store, url)).stream()).toList();
    }

    /**
     * The game's average times. The main story is IGDB's {@code hastily}; {@code normally} mixes in extras and is left
     * out. A failure here answers null, "could not tell", and never costs the rest of the details.
     */
    private TimeToBeat timeToBeat(long gameId) {
        try {
            return post("game_time_to_beats", "fields hastily,completely; where game_id = " + gameId + "; limit 1;", GameTime[].class)
                .stream().findFirst().map(t -> new TimeToBeat(minutes(t.hastily()), minutes(t.completely()))).orElse(TimeToBeat.NONE);
        } catch (CatalogSourceException e) {
            log.warn("IGDB time to beat unavailable: {}", e.getMessage());
            return null;
        }
    }

    private static Integer minutes(Long seconds) {
        return seconds == null || seconds <= 0 || seconds > Integer.MAX_VALUE ? null : Math.toIntExact(Math.round(seconds / 60.0));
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

    /** Games filter by genre, platform, decade and critics' rating; IGDB has no age rating or runtime here. */
    @Override
    public Optional<DiscoverCapabilities> discovery(MediaType type) {
        if (type != MediaType.GAME) return Optional.empty();
        return Optional.of(new DiscoverCapabilities(DiscoverCapabilities.genres(GENRES.keySet()), false, false, true, List.of(),
            List.of(Platform.values()), true, false, DISCOVER_ORDERS, true));
    }

    /**
     * One page of main games as an Apicalypse query built only from this class's id tables, epoch seconds and
     * integers: nothing the user typed reaches it. Popularity is the number of ratings; ordering by rating or release
     * leaves out the games without one. One row past the page tells whether there is a next one.
     */
    @Override
    public DiscoverPage discover(DiscoverQuery query) {
        List<String> where = new ArrayList<>(List.of("version_parent = null"));
        String genres = query.genres().stream().sorted().flatMap(g -> GENRES.getOrDefault(g, List.of()).stream()).distinct()
            .sorted().map(String::valueOf).collect(Collectors.joining(","));
        if (!genres.isEmpty()) where.add("genres = (" + genres + ")");
        String platforms = query.platforms().stream().sorted().map(PLATFORMS::get).map(String::valueOf).collect(Collectors.joining(","));
        if (!platforms.isEmpty()) where.add("platforms = (" + platforms + ")");
        DiscoverQuery.Decade decade = query.decade();
        if (decade != null && decade.firstYear() != null) where.add("first_release_date >= " + yearStart(decade.firstYear()));
        if (decade != null) where.add("first_release_date < " + yearStart(decade.lastYear() + 1));
        if (query.ratingMin() != null) where.add("aggregated_rating >= " + query.ratingMin().movePointRight(1).intValueExact());
        if (query.ratingMax() != null) where.add("aggregated_rating <= " + query.ratingMax().movePointRight(1).intValueExact());
        String sort = switch (query.order()) {
            case RATING -> "aggregated_rating";
            case RELEASE -> "first_release_date";
            case TITLE -> "name";
            default -> "total_rating_count";
        };
        if (query.order() == Order.RATING || query.order() == Order.RELEASE) where.add(sort + " != null");
        List<Game> rows = post("games", FIELDS + " where " + String.join(" & ", where) + "; sort " + sort
            + (query.ascending() ? " asc" : " desc") + "; limit " + (DISCOVER_LIMIT + 1) + "; offset "
            + (query.page() - 1) * DISCOVER_LIMIT + ";", Game[].class);
        List<CatalogItem> items = rows.stream().limit(DISCOVER_LIMIT).map(IgdbCatalogProvider::item).filter(Objects::nonNull).toList();
        return new DiscoverPage(items, rows.size() > DISCOVER_LIMIT);
    }

    private static long yearStart(int year) {
        return LocalDate.of(year, 1, 1).atStartOfDay(ZoneOffset.UTC).toEpochSecond();
    }

    private static Map<MediaGenre, List<Integer>> genreTable() {
        Map<MediaGenre, List<Integer>> table = new EnumMap<>(MediaGenre.class);
        table.put(MediaGenre.ACTION, List.of(25));
        table.put(MediaGenre.ADVENTURE, List.of(31, 2));
        table.put(MediaGenre.FIGHTING, List.of(4));
        table.put(MediaGenre.INDIE, List.of(32));
        table.put(MediaGenre.MUSIC, List.of(7));
        table.put(MediaGenre.PLATFORM, List.of(8));
        table.put(MediaGenre.PUZZLE, List.of(9));
        table.put(MediaGenre.RACING, List.of(10));
        table.put(MediaGenre.RPG, List.of(12));
        table.put(MediaGenre.SHOOTER, List.of(5));
        table.put(MediaGenre.SIMULATION, List.of(13));
        table.put(MediaGenre.SPORTS, List.of(14));
        table.put(MediaGenre.STRATEGY, List.of(15, 11, 16, 24, 36));
        return Collections.unmodifiableMap(table);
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
