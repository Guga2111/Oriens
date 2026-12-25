package com.oriens.oriens_api.entertainment.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.domain.ReleaseInfo;
import com.oriens.oriens_api.exception.WorkDomainException;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.YearMonth;
import java.util.*;
import java.util.concurrent.*;

@Service
@RequiredArgsConstructor
public class ReleaseCalendar {
    private static final Logger log = LoggerFactory.getLogger(ReleaseCalendar.class);
    // Anime discovery reads the matching TMDB seasons after finding the popular series.
    private static final Duration TIMEOUT = Duration.ofSeconds(8);
    private static final Comparator<ReleaseInfo> BY_DATE = Comparator.comparing(ReleaseInfo::date);

    @Schema(name = "EntertainmentReleaseView")
    public enum View { POPULAR, MY_LIST }

    @Schema(name = "EntertainmentReleaseCalendar")
    public record Calendar(List<Event> events, List<MediaType> failedTypes) {}

    @Schema(name = "EntertainmentReleaseEvent")
    public record Event(ReleaseInfo release, LibraryEntryView entry) {}

    private record Key(YearMonth month, MediaType type) {}

    private final CatalogProviders providers;
    private final LibraryViews library;
    private final ExecutorService executor = RequestId.newVirtualThreadExecutor();
    // Cache only shared releases. Membership and versions are projected for the current owner on every request.
    private final Cache<Key, List<ReleaseInfo>> cache = Caffeine.newBuilder()
        .expireAfterWrite(Duration.ofHours(1)).maximumSize(500).build();

    public Calendar calendar(Long owner, YearMonth month, View view, Set<MediaType> requested) {
        EnumSet<MediaType> types = requested == null || requested.isEmpty()
            ? EnumSet.allOf(MediaType.class) : EnumSet.copyOf(requested);
        if (view == View.MY_LIST) {
            return new Calendar(library.releases(owner, month, types).stream()
                .sorted(Comparator.comparing(Event::release, BY_DATE.thenComparing(ReleaseInfo::title))
                    .thenComparing(event -> event.entry().id())).toList(), List.of());
        }
        types.remove(MediaType.BOOK);
        Map<MediaType, CompletableFuture<List<ReleaseInfo>>> pending = new EnumMap<>(MediaType.class);
        types.forEach(type -> pending.put(type, load(month, type)));
        List<MediaType> failed = new ArrayList<>();
        List<ReleaseInfo> releases = new ArrayList<>();
        pending.forEach((type, future) -> outcome(type, future).ifPresentOrElse(releases::addAll, () -> failed.add(type)));
        if (!types.isEmpty() && failed.size() == types.size())
            throw new WorkDomainException("TEMPORARILY_UNAVAILABLE", null, "Os lançamentos estão indisponíveis no momento. Tente de novo.");

        Map<ExternalRef, LibraryEntryView> entries = library.byRefs(owner, releases.stream().map(ReleaseInfo::ref).toList());
        return new Calendar(releases.stream().sorted(BY_DATE)
            .map(release -> new Event(release, entries.get(release.ref()))).toList(), List.copyOf(failed));
    }

    /** Completes with null for a type without a source. */
    private CompletableFuture<List<ReleaseInfo>> load(YearMonth month, MediaType type) {
        CatalogProvider provider = providers.forType(type).orElse(null);
        if (provider == null) return CompletableFuture.completedFuture(null);
        return CompletableFuture.supplyAsync(() -> cache.get(new Key(month, type),
                key -> fetch(provider, key.month(), key.type())), executor)
            .orTimeout(TIMEOUT.toMillis(), TimeUnit.MILLISECONDS);
    }

    /** Empty when the type has no source, or it failed or timed out. Logs on the request's thread, so the line carries its identifier. */
    private Optional<List<ReleaseInfo>> outcome(MediaType type, CompletableFuture<List<ReleaseInfo>> future) {
        try {
            return Optional.ofNullable(future.join());
        } catch (CompletionException | CancellationException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.warn("Catalog releases failed provider={} type={} failure={}",
                providers.forType(type).map(CatalogProvider::id).orElse(null), type, cause.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    private static List<ReleaseInfo> fetch(CatalogProvider provider, YearMonth month, MediaType type) {
        return provider.releases(month.atDay(1), month.atEndOfMonth(), Set.of(type)).stream()
            .filter(Objects::nonNull)
            .filter(release -> release.type() == type && release.ref() != null && provider.id().equals(release.ref().provider())
                && release.date() != null && YearMonth.from(release.date()).equals(month))
            .map(CatalogSanitizer::release).filter(release -> release.title() != null).distinct().toList();
    }

    @PreDestroy
    void close() {
        executor.shutdownNow();
    }
}
