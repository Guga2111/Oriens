package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.adapter.tmdb.TmdbJson.*;
import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.*;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Movies and series from TMDB, in pt-BR with an en-US fallback for an empty title or synopsis. External ids carry
 * the kind ({@code movie:550}, {@code tv:1399}). A series' released episodes come from the dated episodes of the
 * specials and of every season from the last aired one on; earlier seasons have aired whole. A 429, an error status
 * or a network failure is a {@link CatalogSourceException}, never retried here.
 */
public class TmdbCatalogProvider implements CatalogProvider {
    public static final String ID = "tmdb";
    static final String IMAGES = "https://image.tmdb.org/t/p/";
    static final String PT = "pt-BR";
    static final String EN = "en-US";
    /** TMDB appends at most 20 sub-requests to one call. */
    static final int APPEND_MAX = 20;
    private static final Pattern REF = Pattern.compile("(movie|tv):([1-9][0-9]{0,9})");
    private static final Pattern IMAGE_PATH = Pattern.compile("/[A-Za-z0-9_-]{1,100}\\.(jpg|jpeg|png|webp)");
    private static final JsonMapper JSON = JsonMapper.builder()
        .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    private final RestClient http;
    private final Clock clock;

    TmdbCatalogProvider(RestClient http, Clock clock) {
        this.http = http;
        this.clock = clock;
    }

    @Override
    public String id() {
        return ID;
    }

    @Override
    public List<CatalogItem> search(String query, Set<MediaType> types) {
        boolean movies = types.contains(MediaType.MOVIE);
        boolean series = types.contains(MediaType.SERIES);
        if (!movies && !series) return List.of();
        String path = movies && series ? "/search/multi" : movies ? "/search/movie" : "/search/tv";
        Page page = get(path + "?query={query}&language={language}&include_adult=false&page=1",
            Map.of("query", query, "language", PT), Page.class).orElse(new Page(List.of()));
        return results(page).stream()
            .map(r -> summary(r, movies && series ? kind(r.mediaType()) : movies ? MediaType.MOVIE : MediaType.SERIES))
            .filter(Objects::nonNull).toList();
    }

    @Override
    public Optional<CatalogItem> details(ExternalRef ref) {
        Matcher id = parse(ref);
        if (id == null) return Optional.empty();
        long tmdbId = Long.parseLong(id.group(2));
        return "movie".equals(id.group(1)) ? movie(ref, tmdbId) : tv(ref, tmdbId);
    }

    @Override
    public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
        Matcher id = parse(ref);
        if (id == null || !"tv".equals(id.group(1)) || season < 0) return List.of();
        return get("/tv/{id}/season/{season}?language={language}",
            Map.of("id", id.group(2), "season", season, "language", PT), Season.class)
            .map(s -> episodes(season, s)).orElse(List.of());
    }

    /** Popular premieres of the period: movies by primary release date, series by first air date. */
    @Override
    public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) {
        if (from == null || to == null || to.isBefore(from)) return List.of();
        List<ReleaseInfo> releases = new ArrayList<>();
        Map<String, Object> period = Map.of("from", from.toString(), "to", to.toString(), "language", PT);
        if (types.contains(MediaType.MOVIE))
            releases.addAll(releases(MediaType.MOVIE, get("/discover/movie?language={language}&sort_by=popularity.desc"
                + "&include_adult=false&primary_release_date.gte={from}&primary_release_date.lte={to}&page=1", period, Page.class).orElse(null)));
        if (types.contains(MediaType.SERIES))
            releases.addAll(releases(MediaType.SERIES, get("/discover/tv?language={language}&sort_by=popularity.desc"
                + "&include_adult=false&first_air_date.gte={from}&first_air_date.lte={to}&page=1", period, Page.class).orElse(null)));
        return releases;
    }

    private Optional<CatalogItem> movie(ExternalRef ref, long id) {
        Optional<Movie> found = get("/movie/{id}?language={language}", Map.of("id", id, "language", PT), Movie.class);
        if (found.isEmpty()) return Optional.empty();
        Movie pt = found.get();
        Movie en = blank(pt.title()) || blank(pt.overview())
            ? get("/movie/{id}?language={language}", Map.of("id", id, "language", EN), Movie.class).orElse(null) : null;
        LocalDate released = date(pt.releaseDate());
        return Optional.of(new CatalogItem(ref, MediaType.MOVIE, text(pt.title(), en, Movie::title), pt.originalTitle(),
            text(pt.overview(), en, Movie::overview), released, year(released), images(pt.posterPath(), pt.backdropPath()),
            genres(pt.genres()), rating(pt.voteAverage(), pt.voteCount()), positive(pt.runtime()), List.of(), List.of(),
            null, null, null, false));
    }

    private Optional<CatalogItem> tv(ExternalRef ref, long id) {
        Optional<Tv> found = get("/tv/{id}?language={language}", Map.of("id", id, "language", PT), Tv.class);
        if (found.isEmpty()) return Optional.empty();
        Tv pt = found.get();
        Tv en = blank(pt.name()) || blank(pt.overview())
            ? get("/tv/{id}?language={language}", Map.of("id", id, "language", EN), Tv.class).orElse(null) : null;
        LocalDate firstAired = date(pt.firstAirDate());
        return Optional.of(new CatalogItem(ref, MediaType.SERIES, text(pt.name(), en, Tv::name), pt.originalName(),
            text(pt.overview(), en, Tv::overview), firstAired, year(firstAired), images(pt.posterPath(), pt.backdropPath()),
            genres(pt.genres()), rating(pt.voteAverage(), pt.voteCount()), episodeRuntime(pt), seasons(id, pt), List.of(),
            null, null, null, Boolean.TRUE.equals(pt.inProduction())));
    }

    /**
     * The specials and every season from the last aired one on are read episode by episode, in one call. Earlier
     * seasons have aired whole; a season past the append limit falls back to the last and next aired episodes.
     */
    private List<SeasonInfo> seasons(long id, Tv tv) {
        List<SeasonSummary> summaries = tv.seasons() == null ? List.of()
            : tv.seasons().stream().filter(s -> s != null && s.seasonNumber() != null && s.seasonNumber() >= 0).toList();
        Episode last = tv.lastEpisodeToAir();
        int lastAired = last == null || last.seasonNumber() == null ? 0 : last.seasonNumber();
        List<Integer> dated = summaries.stream().map(SeasonSummary::seasonNumber)
            .filter(n -> n == 0 || n >= lastAired).distinct().limit(APPEND_MAX).toList();
        Map<Integer, List<EpisodeInfo>> episodes = dated.isEmpty() ? Map.of() : appendedSeasons(id, dated);
        LocalDate today = LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
        return summaries.stream().map(s -> episodes.containsKey(s.seasonNumber())
            ? SeasonInfo.of(s.seasonNumber(), s.episodeCount(), episodes.get(s.seasonNumber()), today)
            : aired(s, last, tv.nextEpisodeToAir())).toList();
    }

    private Map<Integer, List<EpisodeInfo>> appendedSeasons(long id, List<Integer> numbers) {
        String append = numbers.stream().map(n -> "season/" + n).collect(Collectors.joining(","));
        JsonNode body = get("/tv/{id}?language={language}&append_to_response={append}",
            Map.of("id", id, "language", PT, "append", append), JsonNode.class).orElse(null);
        Map<Integer, List<EpisodeInfo>> seasons = new HashMap<>();
        if (body == null) return seasons;
        for (int n : numbers) {
            JsonNode season = body.get("season/" + n);
            if (season != null && season.isObject()) seasons.put(n, episodes(n, read(season, Season.class)));
        }
        return seasons;
    }

    private static SeasonInfo aired(SeasonSummary s, Episode last, Episode next) {
        int number = s.seasonNumber();
        int count = s.episodeCount() == null ? 0 : Math.max(0, s.episodeCount());
        int lastSeason = last == null || last.seasonNumber() == null ? 0 : last.seasonNumber();
        int released = number < lastSeason ? count
            : number == lastSeason && last.episodeNumber() != null ? Math.min(count, last.episodeNumber()) : 0;
        LocalDate nextDate = next != null && Objects.equals(next.seasonNumber(), number) ? date(next.airDate()) : null;
        return new SeasonInfo(number, count, released, nextDate);
    }

    private static List<EpisodeInfo> episodes(int season, Season s) {
        if (s == null || s.episodes() == null) return List.of();
        return s.episodes().stream().filter(e -> e != null && e.episodeNumber() != null && e.episodeNumber() > 0)
            .map(e -> new EpisodeInfo(season, e.episodeNumber(), blank(e.name()) ? null : e.name(), date(e.airDate()),
                positive(e.runtime())))
            .toList();
    }

    /** The average of the known episode runtimes, else the last aired episode's; unknown stays null, never zero. */
    private static Integer episodeRuntime(Tv tv) {
        OptionalDouble average = tv.episodeRunTime() == null ? OptionalDouble.empty()
            : tv.episodeRunTime().stream().filter(r -> r != null && r > 0).mapToInt(Integer::intValue).average();
        if (average.isPresent()) return (int) Math.round(average.getAsDouble());
        return tv.lastEpisodeToAir() == null ? null : positive(tv.lastEpisodeToAir().runtime());
    }

    private static List<ReleaseInfo> releases(MediaType type, Page page) {
        return results(page).stream().map(r -> {
            CatalogItem item = summary(r, type);
            return item == null || item.releaseDate() == null ? null
                : new ReleaseInfo(item.ref(), type, item.title(), item.images(), item.releaseDate(), null, null);
        }).filter(Objects::nonNull).toList();
    }

    /** A search or discover result as a summary item, or null for a person or a result without id or title. */
    private static CatalogItem summary(Result r, MediaType type) {
        if (type == null || r.id() == null || r.id() <= 0) return null;
        boolean movie = type == MediaType.MOVIE;
        String title = movie ? r.title() : r.name();
        if (blank(title)) return null;
        LocalDate released = date(movie ? r.releaseDate() : r.firstAirDate());
        return new CatalogItem(new ExternalRef(ID, (movie ? "movie:" : "tv:") + r.id()), type, title,
            movie ? r.originalTitle() : r.originalName(), r.overview(), released, year(released),
            images(r.posterPath(), r.backdropPath()), List.of(), rating(r.voteAverage(), r.voteCount()), null, List.of(),
            List.of(), null, null, null, false);
    }

    private static MediaType kind(String mediaType) {
        if ("movie".equals(mediaType)) return MediaType.MOVIE;
        return "tv".equals(mediaType) ? MediaType.SERIES : null;
    }

    /** Poster w342 for cards, w780 for the detail and backdrop w1280 for the banner, only on image.tmdb.org. */
    static ImageSet images(String poster, String backdrop) {
        return new ImageSet(image("w342", poster), image("w780", poster), image("w1280", backdrop));
    }

    private static String image(String size, String path) {
        return path != null && IMAGE_PATH.matcher(path).matches() ? IMAGES + size + path : null;
    }

    /**
     * GET on the fixed TMDB base URL with strictly encoded variables. A 404 is empty; any other failure is a
     * {@link CatalogSourceException} whose message names only the status or the failure type.
     */
    private <T> Optional<T> get(String uri, Map<String, ?> variables, Class<T> type) {
        String body;
        try {
            body = http.get().uri(uri, variables).exchange((request, response) -> {
                int status = response.getStatusCode().value();
                if (status == 404) return null;
                if (status == 429) throw new CatalogSourceException("TMDB rate limit (429)");
                if (status < 200 || status > 299) throw new CatalogSourceException("TMDB status " + status);
                return response.bodyTo(String.class);
            });
        } catch (CatalogSourceException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new CatalogSourceException("TMDB request failed: " + e.getClass().getSimpleName());
        }
        return body == null || body.isBlank() ? Optional.empty() : Optional.ofNullable(read(body, type));
    }

    private static <T> T read(String body, Class<T> type) {
        try {
            return JSON.readValue(body, type);
        } catch (RuntimeException e) {
            throw new CatalogSourceException("TMDB response unreadable: " + e.getClass().getSimpleName());
        }
    }

    private static <T> T read(JsonNode node, Class<T> type) {
        try {
            return JSON.treeToValue(node, type);
        } catch (RuntimeException e) {
            throw new CatalogSourceException("TMDB response unreadable: " + e.getClass().getSimpleName());
        }
    }

    private static List<Result> results(Page page) {
        return page == null || page.results() == null ? List.of() : page.results().stream().filter(Objects::nonNull).toList();
    }

    private static Matcher parse(ExternalRef ref) {
        if (ref == null || !ID.equals(ref.provider()) || ref.externalId() == null) return null;
        Matcher m = REF.matcher(ref.externalId());
        return m.matches() ? m : null;
    }

    private static <T> String text(String pt, T en, Function<T, String> field) {
        if (!blank(pt)) return pt;
        String fallback = en == null ? null : field.apply(en);
        return blank(fallback) ? null : fallback;
    }

    private static List<String> genres(List<Genre> genres) {
        return genres == null ? List.of()
            : genres.stream().filter(g -> g != null && !blank(g.name())).map(Genre::name).toList();
    }

    /** TMDB answers 0 when nobody voted: that is no rating. */
    private static BigDecimal rating(BigDecimal average, Integer votes) {
        return average == null || votes == null || votes <= 0 ? null : average;
    }

    private static Integer positive(Integer value) {
        return value == null || value <= 0 ? null : value;
    }

    private static LocalDate date(String value) {
        if (blank(value)) return null;
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static Integer year(LocalDate date) {
        return date == null ? null : date.getYear();
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
