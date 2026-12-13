package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.adapter.tmdb.TmdbJson.*;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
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
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Movies and series from TMDB, in pt-BR with an en-US fallback for an empty title or synopsis. External ids carry
 * the kind ({@code movie:550}, {@code tv:1399}). A series' released episodes come from the dated episodes of the
 * specials and of every season from the last aired one on; earlier seasons have aired whole. A 429, an error status
 * or a network failure is a {@link CatalogSourceException}, never retried here.
 *
 * <p>A series that anime-lists slices is ANIME: it appears as its Japanese seasons ({@code anime:<AniDB id>}), never
 * as the series itself. Each slice is one season of its own whose episode N is TMDB episode offset + N of the sliced
 * TMDB season. A series without slices stays SERIES with the TMDB seasons.
 */
public class TmdbCatalogProvider implements CatalogProvider {
    public static final String ID = "tmdb";
    static final String IMAGES = "https://image.tmdb.org/t/p/";
    static final String PT = "pt-BR";
    static final String EN = "en-US";
    /** TMDB appends at most 20 sub-requests to one call. */
    static final int APPEND_MAX = 20;
    private static final Pattern REF = Pattern.compile("(movie|tv|anime):([1-9][0-9]{0,9})");
    private static final Pattern IMAGE_PATH = Pattern.compile("/[A-Za-z0-9_-]{1,100}\\.(jpg|jpeg|png|webp)");
    private static final JsonMapper JSON = JsonMapper.builder()
        .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();

    private final RestClient http;
    private final AnimeSlices animeSlices;
    private final Clock clock;

    TmdbCatalogProvider(RestClient http, AnimeSlices animeSlices, Clock clock) {
        this.http = http;
        this.animeSlices = animeSlices;
        this.clock = clock;
    }

    /** The TMDB season of one slice: its episodes renumbered from 1, and whether no later slice follows it. */
    private record SlicedSeason(Tv tv, Season season, int episodeCount, List<EpisodeInfo> episodes, boolean last) {}

    @Override
    public String id() {
        return ID;
    }

    @Override
    public List<CatalogItem> search(String query, Set<MediaType> types) {
        boolean movies = types.contains(MediaType.MOVIE);
        boolean series = types.contains(MediaType.SERIES);
        boolean anime = types.contains(MediaType.ANIME);
        boolean tv = series || anime;
        if (!movies && !tv) return List.of();
        String path = movies && tv ? "/search/multi" : movies ? "/search/movie" : "/search/tv";
        Page page = get(path + "?query={query}&language={language}&include_adult=false&page=1",
            Map.of("query", query, "language", PT), Page.class).orElse(new Page(List.of()));
        List<Result> results = results(page);
        Function<Result, MediaType> kind = r -> movies && tv ? kind(r.mediaType()) : movies ? MediaType.MOVIE : MediaType.SERIES;
        Map<Integer, List<AnimeSeasonSlice>> sliced = tv ? animeSlices.forSeries(results.stream()
            .filter(r -> kind.apply(r) == MediaType.SERIES).map(r -> tvId(r.id())).filter(Objects::nonNull).toList()) : Map.of();
        List<CatalogItem> found = new ArrayList<>();
        for (Result r : results) {
            MediaType type = kind.apply(r);
            List<AnimeSeasonSlice> slices = type == MediaType.SERIES ? sliced.get(tvId(r.id())) : null;
            if (slices != null) {
                if (anime) slices.stream().map(s -> animeSummary(r, s)).filter(Objects::nonNull).forEach(found::add);
            } else if (type == MediaType.MOVIE || series) {
                CatalogItem item = summary(r, type);
                if (item != null) found.add(item);
            }
        }
        return found;
    }

    @Override
    public Optional<CatalogItem> details(ExternalRef ref) {
        Matcher id = parse(ref);
        if (id == null) return Optional.empty();
        return switch (id.group(1)) {
            case "movie" -> movie(ref, Long.parseLong(id.group(2)));
            case "tv" -> tv(ref, Long.parseLong(id.group(2)));
            default -> animeSlices.find(id.group(2)).flatMap(slice -> anime(ref, slice));
        };
    }

    @Override
    public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
        Matcher id = parse(ref);
        if (id == null || "movie".equals(id.group(1)) || season < 0) return List.of();
        if ("anime".equals(id.group(1)))
            return season != 1 ? List.of() : animeSlices.find(id.group(2)).flatMap(this::sliced)
                .map(SlicedSeason::episodes).orElse(List.of());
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
                + "&include_adult=false&primary_release_date.gte={from}&primary_release_date.lte={to}&page=1", period, Page.class).orElse(null), Map.of()));
        if (types.contains(MediaType.SERIES)) {
            Page page = get("/discover/tv?language={language}&sort_by=popularity.desc"
                + "&include_adult=false&first_air_date.gte={from}&first_air_date.lte={to}&page=1", period, Page.class).orElse(null);
            releases.addAll(releases(MediaType.SERIES, page, releaseSlices(page)));
        }
        if (types.contains(MediaType.ANIME)) {
            // A Japanese season may premiere years after the TMDB series first aired.
            Page page = get("/discover/tv?language={language}&sort_by=popularity.desc"
                + "&include_adult=false&air_date.gte={from}&air_date.lte={to}&page=1",
                period, Page.class).orElse(null);
            releases.addAll(animeReleases(page, from, to));
        }
        return releases;
    }

    private Map<Integer, List<AnimeSeasonSlice>> releaseSlices(Page page) {
        List<Integer> ids = results(page).stream().map(result -> tvId(result.id())).filter(Objects::nonNull).toList();
        return ids.isEmpty() ? Map.of() : animeSlices.forSeries(ids);
    }

    private List<ReleaseInfo> animeReleases(Page page, LocalDate from, LocalDate to) {
        Map<Integer, List<AnimeSeasonSlice>> bySeries = releaseSlices(page);
        if (bySeries.isEmpty()) return List.of();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<CompletableFuture<List<ReleaseInfo>>> pending = results(page).stream()
                .filter(result -> !blank(result.name()) && tvId(result.id()) != null && bySeries.containsKey(tvId(result.id())))
                .map(result -> CompletableFuture.supplyAsync(
                    () -> animePremieres(result, bySeries.get(tvId(result.id())), from, to), executor))
                .toList();
            return pending.stream().flatMap(future -> future.join().stream()).toList();
        } catch (CompletionException e) {
            if (e.getCause() instanceof CatalogSourceException failure) throw failure;
            throw e;
        }
    }

    private List<ReleaseInfo> animePremieres(Result result, List<AnimeSeasonSlice> slices, LocalDate from, LocalDate to) {
        List<Integer> numbers = slices.stream().map(AnimeSeasonSlice::tmdbSeason).distinct().toList();
        Map<Integer, Season> seasons = new HashMap<>();
        for (int start = 0; start < numbers.size(); start += APPEND_MAX) {
            seasons.putAll(seasonPayloads(result.id(), numbers.subList(start, Math.min(start + APPEND_MAX, numbers.size()))));
        }
        List<ReleaseInfo> premieres = new ArrayList<>();
        for (AnimeSeasonSlice slice : slices) {
            Season season = seasons.get(slice.tmdbSeason());
            if (season == null || season.episodes() == null) continue;
            LocalDate date = season.episodes().stream().filter(Objects::nonNull)
                .filter(episode -> Objects.equals(episode.episodeNumber(), slice.episodeOffset() + 1))
                .map(episode -> date(episode.airDate())).filter(Objects::nonNull).findFirst().orElse(null);
            if (date == null || date.isBefore(from) || date.isAfter(to)) continue;
            premieres.add(new ReleaseInfo(animeRef(slice), MediaType.ANIME, slice.title(result.name()),
                images(seasonPoster(season, result.posterPath()), result.backdropPath()), date, null, null));
        }
        return premieres;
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
            null, null, null, false, null, List.of()));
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
            null, null, null, Boolean.TRUE.equals(pt.inProduction()), null, List.of()));
    }

    /**
     * One Japanese season: the series' texts and genres in pt-BR (en-US fallback), titled "<series> — Nª temporada",
     * with the season's poster when it has one. It is in production only when it is the last slice of its TMDB season
     * and TMDB's next episode falls in it.
     */
    private Optional<CatalogItem> anime(ExternalRef ref, AnimeSeasonSlice slice) {
        Optional<SlicedSeason> found = sliced(slice);
        if (found.isEmpty()) return Optional.empty();
        SlicedSeason cut = found.get();
        Tv pt = cut.tv();
        Tv en = blank(pt.name()) || blank(pt.overview())
            ? get("/tv/{id}?language={language}", Map.of("id", slice.tmdbTvId(), "language", EN), Tv.class).orElse(null) : null;
        String series = text(pt.name(), en, Tv::name);
        LocalDate first = cut.episodes().stream().filter(e -> e.number() == 1).map(EpisodeInfo::airDate).filter(Objects::nonNull)
            .findFirst().orElse(null);
        OptionalDouble runtime = cut.episodes().stream().map(EpisodeInfo::runtimeMinutes).filter(Objects::nonNull)
            .mapToInt(Integer::intValue).average();
        String poster = seasonPoster(cut.season(), pt.posterPath());
        Episode next = pt.nextEpisodeToAir();
        boolean airing = cut.last() && Boolean.TRUE.equals(pt.inProduction()) && next != null
            && Objects.equals(next.seasonNumber(), slice.tmdbSeason()) && next.episodeNumber() != null
            && next.episodeNumber() > slice.episodeOffset();
        LocalDate today = LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
        return Optional.of(new CatalogItem(ref, MediaType.ANIME, series == null ? null : slice.title(series),
            pt.originalName(), text(pt.overview(), en, Tv::overview), first, year(first), images(poster, pt.backdropPath()),
            genres(pt.genres()), rating(pt.voteAverage(), pt.voteCount()),
            runtime.isPresent() ? (Integer) (int) Math.round(runtime.getAsDouble()) : episodeRuntime(pt),
            List.of(SeasonInfo.of(1, cut.episodeCount(), cut.episodes(), today)), List.of(), null, null, null, airing, null, List.of()));
    }

    /** The series and its sliced TMDB season in one call; empty when TMDB no longer knows either. */
    private Optional<SlicedSeason> sliced(AnimeSeasonSlice slice) {
        int number = slice.tmdbSeason();
        JsonNode body = get("/tv/{id}?language={language}&append_to_response={append}",
            Map.of("id", slice.tmdbTvId(), "language", PT, "append", "season/" + number), JsonNode.class).orElse(null);
        JsonNode node = body == null ? null : body.get("season/" + number);
        if (node == null || !node.isObject()) return Optional.empty();
        Tv tv = read(body, Tv.class);
        Season season = read(node, Season.class);
        List<EpisodeInfo> episodes = episodes(number, season);
        int announced = tv.seasons() == null ? 0 : tv.seasons().stream()
            .filter(s -> s != null && Objects.equals(s.seasonNumber(), number) && s.episodeCount() != null)
            .mapToInt(SeasonSummary::episodeCount).max().orElse(0);
        int seasonEpisodes = Math.max(announced, episodes.stream().mapToInt(EpisodeInfo::number).max().orElse(0));
        List<AnimeSeasonSlice> series = animeSlices.forSeries(List.of(slice.tmdbTvId())).getOrDefault(slice.tmdbTvId(), List.of(slice));
        int count = slice.episodeCount(series, seasonEpisodes);
        List<EpisodeInfo> own = episodes.stream()
            .filter(e -> e.number() > slice.episodeOffset() && e.number() <= slice.episodeOffset() + count)
            .map(e -> new EpisodeInfo(1, e.number() - slice.episodeOffset(), e.title(), e.airDate(), e.runtimeMinutes()))
            .toList();
        return Optional.of(new SlicedSeason(tv, season, count, own, slice.episodeOffset() + count >= seasonEpisodes));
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
        return seasonPayloads(id, numbers).entrySet().stream()
            .collect(Collectors.toMap(Map.Entry::getKey, entry -> episodes(entry.getKey(), entry.getValue())));
    }

    private Map<Integer, Season> seasonPayloads(long id, List<Integer> numbers) {
        String append = numbers.stream().map(n -> "season/" + n).collect(Collectors.joining(","));
        JsonNode body = get("/tv/{id}?language={language}&append_to_response={append}",
            Map.of("id", id, "language", PT, "append", append), JsonNode.class).orElse(null);
        Map<Integer, Season> seasons = new HashMap<>();
        if (body == null) return seasons;
        for (int n : numbers) {
            JsonNode season = body.get("season/" + n);
            if (season != null && season.isObject()) seasons.put(n, read(season, Season.class));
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

    private static List<ReleaseInfo> releases(MediaType type, Page page, Map<Integer, List<AnimeSeasonSlice>> sliced) {
        return results(page).stream().filter(r -> type != MediaType.SERIES || (tvId(r.id()) != null && !sliced.containsKey(tvId(r.id())))).map(r -> {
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
            List.of(), null, null, null, false, null, List.of());
    }

    /** A sliced series' search result as one of its Japanese seasons; dates come only with the details. */
    private static CatalogItem animeSummary(Result r, AnimeSeasonSlice slice) {
        if (blank(r.name())) return null;
        return new CatalogItem(animeRef(slice), MediaType.ANIME, slice.title(r.name()), r.originalName(), r.overview(),
            null, null, images(r.posterPath(), r.backdropPath()), List.of(), rating(r.voteAverage(), r.voteCount()),
            null, List.of(), List.of(), null, null, null, false, null, List.of());
    }

    private static ExternalRef animeRef(AnimeSeasonSlice slice) {
        return new ExternalRef(ID, "anime:" + slice.sourceKey());
    }

    private static String seasonPoster(Season season, String fallback) {
        String poster = season.posterPath();
        return poster != null && IMAGE_PATH.matcher(poster).matches() ? poster : fallback;
    }

    private static Integer tvId(Long id) {
        return id == null || id <= 0 || id > Integer.MAX_VALUE ? null : id.intValue();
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
