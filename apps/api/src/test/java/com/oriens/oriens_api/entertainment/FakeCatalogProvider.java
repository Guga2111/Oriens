package com.oriens.oriens_api.entertainment;

import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import com.oriens.oriens_api.entertainment.domain.*;

import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

/** In-memory adapter for tests: answers from fixed items, can fail or stall, and counts calls. */
public class FakeCatalogProvider implements CatalogProvider {
    private final String id;
    private final List<CatalogItem> items = new ArrayList<>();
    private final Map<String, CatalogItem> byExternalId = new ConcurrentHashMap<>();
    public final AtomicInteger searches = new AtomicInteger();
    public final AtomicInteger detailCalls = new AtomicInteger();
    public final AtomicInteger episodeCalls = new AtomicInteger();
    public final AtomicInteger releaseCalls = new AtomicInteger();
    private final Map<String, List<EpisodeInfo>> episodes = new ConcurrentHashMap<>();
    private volatile RuntimeException failure;
    private volatile long delayMillis;

    public FakeCatalogProvider(String id) { this.id = id; }

    public FakeCatalogProvider with(CatalogItem item) {
        items.add(item);
        byExternalId.put(item.ref().externalId(), item);
        return this;
    }

    /** The episodes the source lists for one season of an item. */
    public FakeCatalogProvider withEpisodes(String externalId, int season, List<EpisodeInfo> listed) {
        episodes.put(externalId + "#" + season, listed);
        return this;
    }

    public FakeCatalogProvider failing(RuntimeException failure) { this.failure = failure; return this; }

    public FakeCatalogProvider stalling(long delayMillis) { this.delayMillis = delayMillis; return this; }

    public void reset() {
        items.clear(); byExternalId.clear(); episodes.clear(); searches.set(0); detailCalls.set(0); episodeCalls.set(0); releaseCalls.set(0);
        failure = null; delayMillis = 0;
    }

    @Override public String id() { return id; }

    @Override public List<CatalogItem> search(String query, Set<MediaType> types) {
        searches.incrementAndGet();
        act();
        return items.stream().filter(i -> types.contains(i.type())).toList();
    }

    @Override public Optional<CatalogItem> details(ExternalRef ref) {
        detailCalls.incrementAndGet();
        act();
        return Optional.ofNullable(byExternalId.get(ref.externalId()));
    }

    @Override public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
        episodeCalls.incrementAndGet();
        act();
        return episodes.getOrDefault(ref.externalId() + "#" + season, List.of());
    }

    @Override public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) {
        releaseCalls.incrementAndGet();
        act();
        return items.stream().filter(i -> types.contains(i.type()) && i.releaseDate() != null
                && !i.releaseDate().isBefore(from) && !i.releaseDate().isAfter(to))
            .map(i -> new ReleaseInfo(i.ref(), i.type(), i.title(), i.images(), i.releaseDate(), null, null)).toList();
    }

    private void act() {
        if (delayMillis > 0) {
            try { Thread.sleep(delayMillis); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        if (failure != null) throw failure;
    }

    public static CatalogItem item(String provider, String externalId, MediaType type, String title) {
        return item(provider, externalId, type, title, Function.identity());
    }

    public static CatalogItem item(String provider, String externalId, MediaType type, String title,
                                   Function<CatalogItem, CatalogItem> change) {
        return change.apply(new CatalogItem(new ExternalRef(provider, externalId), type, title, null, null, null, null,
            new ImageSet("https://image.tmdb.org/t/p/w342/a.jpg", "https://image.tmdb.org/t/p/w780/a.jpg", null),
            List.of(), null, null, List.of(), List.of(), null, null, null, false, null, List.of()));
    }

    public static CatalogSourceException down() { return new CatalogSourceException("source down"); }
}
