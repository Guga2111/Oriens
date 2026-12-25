package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import io.swagger.v3.oas.annotations.media.Schema;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Function;
import java.util.stream.IntStream;

import static java.util.stream.Collectors.toMap;

/**
 * The episode checklist of a library entry: every season of the snapshot with its episodes' titles, air dates and
 * runtimes from the item's source (cached for 24 h per season). Whether an episode is released follows the same rule
 * the tracking applies when marking it. Reads run outside any transaction, so no database connection waits on the
 * source. Seasons missing from the cache are fetched in parallel under one deadline for the whole guide; a season that
 * fails or misses it answers 503 (the client falls back to the snapshot's season structure) and is not cached, while
 * the seasons that did answer are.
 */
@Service
public class EpisodeGuide {
    private static final Logger log = LoggerFactory.getLogger(EpisodeGuide.class);
    static final Duration EPISODES_TTL = Duration.ofHours(24);
    /** The tracking accepts episode numbers up to this; a season never lists more. */
    static final int EPISODES_MAX = 2_000;
    /** The whole guide waits this long for the source: a little over one read timeout, as the seasons run in parallel. */
    static final Duration TIMEOUT = Duration.ofSeconds(5);

    private final LibraryEntryRepository entries;
    private final MediaItemRepository items;
    private final MediaExternalRefRepository refs;
    private final CatalogProviders providers;
    private final Clock clock;
    private final Duration timeout;
    private final Cache<SeasonKey, List<EpisodeInfo>> episodes =
        Caffeine.newBuilder().expireAfterWrite(EPISODES_TTL).maximumSize(5_000).build();
    private final ExecutorService executor = RequestId.newVirtualThreadExecutor();

    @Autowired
    public EpisodeGuide(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                        CatalogProviders providers, Clock clock) {
        this(entries, items, refs, providers, clock, TIMEOUT);
    }

    EpisodeGuide(LibraryEntryRepository entries, MediaItemRepository items, MediaExternalRefRepository refs,
                 CatalogProviders providers, Clock clock, Duration timeout) {
        this.entries = entries;
        this.items = items;
        this.refs = refs;
        this.providers = providers;
        this.clock = clock;
        this.timeout = timeout;
    }

    record SeasonKey(ExternalRef ref, int season) {}

    @Schema(name = "EntertainmentEpisodeGuide")
    public record View(List<Season> seasons) {}

    @Schema(name = "EntertainmentGuideSeason")
    public record Season(int number, List<Episode> episodes) {}

    /** {@code title}, {@code airDate} and {@code runtimeMinutes} are null when the source does not know them. */
    @Schema(name = "EntertainmentGuideEpisode")
    public record Episode(int number, String title, LocalDate airDate, Integer runtimeMinutes, boolean released) {}

    public View guide(Long owner, Long entryId) {
        LibraryEntry entry = entries.findByIdAndUserId(entryId, owner).orElseThrow(LibraryViews::missing);
        MediaItem item = items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
        if (!LibraryViews.episodic(item)) throw new WorkDomainException("WRONG_MEDIA_TYPE", null, "Só séries e animes têm episódios.");
        ExternalRef ref = refs.findFirstByItemIdOrderByIdAsc(item.getId())
            .map(r -> new ExternalRef(r.getProvider(), r.getExternalId())).orElseThrow(EpisodeGuide::unavailable);
        CatalogProvider provider = providers.forType(item.getType())
            .filter(p -> p.id().equals(ref.provider())).orElseThrow(EpisodeGuide::unavailable);
        EpisodeSchedule schedule = EpisodeSchedule.of(item, LibraryViews.today(clock));
        List<SeasonInfo> seasons = item.getSeasons() == null ? List.of()
            : item.getSeasons().stream().sorted(Comparator.comparingInt(SeasonInfo::number)).toList();
        Map<Integer, List<EpisodeInfo>> listed = fetch(provider, ref, seasons.stream().map(SeasonInfo::number).toList());
        return new View(seasons.stream().map(s -> season(s, listed.get(s.number()), schedule)).toList());
    }

    /**
     * Episodes 1 to the larger of the snapshot's count and the source's last number; one the source does not list
     * keeps only its number.
     */
    static Season season(SeasonInfo info, List<EpisodeInfo> listed, EpisodeSchedule schedule) {
        Map<Integer, EpisodeInfo> byNumber = listed.stream().filter(e -> e.number() >= 1 && e.number() <= EPISODES_MAX)
            .collect(toMap(EpisodeInfo::number, Function.identity(), (a, b) -> a));
        int last = Math.max(info.episodeCount() == null ? 0 : info.episodeCount(),
            byNumber.keySet().stream().mapToInt(Integer::intValue).max().orElse(0));
        return new Season(info.number(), IntStream.rangeClosed(1, Math.min(last, EPISODES_MAX)).mapToObj(n -> {
            EpisodeInfo e = byNumber.get(n);
            boolean released = schedule.released(new EpisodeRef(info.number(), n));
            return e == null ? new Episode(n, null, null, null, released)
                : new Episode(n, e.title(), e.airDate(), e.runtimeMinutes(), released);
        }).toList());
    }

    /**
     * The episodes of each season, from the cache or the source. The missing seasons are asked at once and the guide
     * waits for all of them up to {@link #timeout}; each season that answers is cached on arrival (even after the
     * deadline), so a retry only
     * asks again for the ones that failed. Only the adapter id and the failure type are logged.
     */
    Map<Integer, List<EpisodeInfo>> fetch(CatalogProvider provider, ExternalRef ref, List<Integer> seasons) {
        Map<Integer, CompletableFuture<List<EpisodeInfo>>> pending = new LinkedHashMap<>();
        for (int season : seasons) {
            SeasonKey key = new SeasonKey(ref, season);
            List<EpisodeInfo> cached = episodes.getIfPresent(key);
            pending.put(season, cached != null ? CompletableFuture.completedFuture(cached)
                : CompletableFuture.supplyAsync(() -> provider.episodes(ref, season).stream().map(CatalogSanitizer::episode).toList(), executor)
                    .thenApply(found -> { episodes.put(key, found); return found; }));
        }
        try {
            CompletableFuture.allOf(pending.values().toArray(CompletableFuture[]::new))
                .orTimeout(timeout.toMillis(), TimeUnit.MILLISECONDS).join();
        } catch (CompletionException | CancellationException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.warn("Catalog episodes failed provider={} failure={}", provider.id(), cause.getClass().getSimpleName());
            throw unavailable();
        }
        Map<Integer, List<EpisodeInfo>> found = new HashMap<>();
        pending.forEach((season, future) -> found.put(season, future.join()));
        return found;
    }

    private static WorkDomainException unavailable() {
        return new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "A fonte dos episódios está indisponível no momento. Tente de novo.");
    }
}
