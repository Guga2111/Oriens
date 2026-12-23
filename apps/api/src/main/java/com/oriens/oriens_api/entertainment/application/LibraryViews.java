package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository.WatchedEpisode;
import com.oriens.oriens_api.entertainment.application.LibraryEntryView.*;
import com.oriens.oriens_api.entertainment.application.LibraryEntryRepository.ReleaseCandidate;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.function.Function;

import static java.util.stream.Collectors.*;

/** Batch projection of library entries: one query per link type, never one per entry. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LibraryViews {
    static final int PAGE_MAX = 100;

    private final LibraryEntryRepository entries;
    private final LibraryEntrySearch search;
    private final ConsumptionCycleRepository cycles;
    private final ConsumptionRecordRepository records;
    private final MediaItemRepository items;
    private final MediaExternalRefRepository refs;
    private final CollectionRepository collections;
    private final CycleQuoteRepository quotes;
    private final Clock clock;

    public PageResponse<LibraryEntryView> page(Long owner, LibraryFilter filter, int page, int size) {
        PageRequest request = pageRequest(page, size);
        if (filter.collectionId() != null && !collections.existsByIdAndUserId(filter.collectionId(), owner))
            throw CollectionViews.missing();
        Page<LibraryEntry> found = search.page(owner, filter, request);
        return PageResponse.of(views(owner, found.getContent()), request, found.getTotalElements());
    }

    public Detail detail(Long owner, Long entryId) {
        LibraryEntry entry = entries.findByIdAndUserId(entryId, owner).orElseThrow(LibraryViews::missing);
        LibraryEntryView view = view(owner, entry);
        MediaItem item = items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
        ExternalRef ref = refs.findFirstByItemIdOrderByIdAsc(item.getId())
            .map(r -> new ExternalRef(r.getProvider(), r.getExternalId())).orElse(null);
        List<LibraryEntryView.Event> trail = view.cycle() == null ? List.of()
            : records.ofCycle(owner, view.cycle().id()).stream().map(LibraryEntryView.Event::of).toList();
        List<ConsumptionCycle> all = view.cycle() == null ? List.of() : cycles.findByEntryIdAndUserIdOrderByNumberAsc(entryId, owner);
        Map<Long, Integer> quoted = item.getType() == MediaType.BOOK ? quoted(owner, all) : Map.of();
        return new Detail(view, MediaItemView.of(item, ref), trail,
            all.stream().map(c -> cycle(c, quoted.getOrDefault(c.getId(), 0))).toList());
    }

    /** How many quotes each of these reading cycles holds, in one query. */
    private Map<Long, Integer> quoted(Long owner, List<ConsumptionCycle> reading) {
        if (reading.isEmpty()) return Map.of();
        return quotes.counts(owner, reading.stream().map(ConsumptionCycle::getId).toList()).stream()
            .collect(toMap(CycleQuoteRepository.CycleCount::cycleId, c -> Math.toIntExact(c.quotes())));
    }

    /** The owner's entries of the items behind these references, keyed by reference; absent when not in the library. */
    public Map<ExternalRef, LibraryEntryView> byRefs(Long owner, Collection<ExternalRef> wanted) {
        if (wanted.isEmpty()) return Map.of();
        Set<ExternalRef> refsWanted = Set.copyOf(wanted);
        Map<ExternalRef, LibraryEntry> found = new HashMap<>();
        for (LibraryEntryRepository.ByRef row : entries.ownedByExternalIds(owner, refsWanted.stream().map(ExternalRef::externalId).collect(toSet()))) {
            ExternalRef ref = new ExternalRef(row.provider(), row.externalId());
            if (refsWanted.contains(ref)) found.put(ref, row.entry());
        }
        Map<Long, LibraryEntryView> byId = views(owner, found.values().stream().distinct().toList()).stream()
            .collect(toMap(LibraryEntryView::id, Function.identity()));
        Map<ExternalRef, LibraryEntryView> result = new HashMap<>();
        found.forEach((ref, entry) -> result.put(ref, byId.get(entry.getId())));
        return result;
    }

    public LibraryEntryView view(Long owner, LibraryEntry entry) {
        return views(owner, List.of(entry)).getFirst();
    }

    /** Calendar dates come from the shared snapshot, including publication dates and episode air dates. */
    public List<ReleaseCalendar.Event> releases(Long owner, YearMonth month, Set<MediaType> types) {
        LocalDate today = today(clock);
        var candidates = entries.releaseCandidates(owner, types, month.atDay(1), month.atEndOfMonth(), today);
        Map<Long, List<ReleaseInfo>> releases = new LinkedHashMap<>();
        Map<Long, MediaItem> media = new HashMap<>();
        List<LibraryEntry> shown = new ArrayList<>();
        for (ReleaseCandidate candidate : candidates) {
            MediaItem item = candidate.item();
            LibraryEntry entry = candidate.entry();
            List<ReleaseInfo> dates = new ArrayList<>(2);
            LocalDate premiere = item.getReleaseDate();
            if (inMonth(month, premiere) && (item.getType() != MediaType.BOOK || premiere.isAfter(today)))
                dates.add(new ReleaseInfo(null, item.getType(), item.getTitle(), item.images(), premiere, null, null));
            if (entry.getStatus() == ConsumptionStatus.IN_PROGRESS && episodic(item))
                EpisodeSchedule.of(item, today).upcoming().filter(next -> inMonth(month, next.airDate()))
                    .ifPresent(next -> dates.add(new ReleaseInfo(null, item.getType(), item.getTitle(), item.images(),
                        next.airDate(), next.episode().season(), next.episode().episode())));
            if (dates.isEmpty()) continue;
            releases.put(entry.getId(), dates);
            media.put(item.getId(), item);
            shown.add(entry);
        }
        return views(owner, shown, media).stream().flatMap(entry -> releases.get(entry.id()).stream()
            .map(date -> new ReleaseCalendar.Event(date, entry))).toList();
    }

    private static boolean inMonth(YearMonth month, LocalDate date) {
        return date != null && YearMonth.from(date).equals(month);
    }

    public List<LibraryEntryView> views(Long owner, List<LibraryEntry> source) {
        if (source.isEmpty()) return List.of();
        return views(owner, source, media(source));
    }

    /** The items behind these entries, keyed by id, in one query. */
    Map<Long, MediaItem> media(List<LibraryEntry> source) {
        return items.findAllById(source.stream().map(LibraryEntry::getMediaItemId).collect(toSet()))
            .stream().collect(toMap(MediaItem::getId, Function.identity()));
    }

    /** As {@link #views(Long, List)}, with the entries' items already loaded. */
    List<LibraryEntryView> views(Long owner, List<LibraryEntry> source, Map<Long, MediaItem> media) {
        if (source.isEmpty()) return List.of();
        Map<Long, ConsumptionCycle> latest = cycles.latest(owner, source.stream().map(LibraryEntry::getId).toList())
            .stream().collect(toMap(ConsumptionCycle::getEntryId, Function.identity()));
        List<Long> episodic = source.stream().filter(e -> episodic(media.get(e.getMediaItemId())) && latest.containsKey(e.getId()))
            .map(e -> latest.get(e.getId()).getId()).toList();
        Map<Long, Set<EpisodeRef>> watched = episodic.isEmpty() ? Map.of() : records.episodes(owner, episodic).stream()
            .collect(groupingBy(WatchedEpisode::cycleId, mapping(w -> new EpisodeRef(w.season(), w.episode()), toSet())));
        Map<Long, Integer> ratings = ratings(owner, latest.values());
        Map<Long, Integer> quoted = quoted(owner, source.stream()
            .filter(e -> media.get(e.getMediaItemId()).getType() == MediaType.BOOK && latest.containsKey(e.getId()))
            .map(e -> latest.get(e.getId())).toList());
        LocalDate today = today(clock);
        return source.stream().map(e -> {
            ConsumptionCycle cycle = latest.get(e.getId());
            return of(e, media.get(e.getMediaItemId()), cycle,
                cycle == null ? Set.of() : watched.getOrDefault(cycle.getId(), Set.of()), ratings.get(e.getId()),
                cycle == null ? 0 : quoted.getOrDefault(cycle.getId(), 0), today);
        }).toList();
    }

    /**
     * The card's rating per entry: the latest cycle's own when it has one. Only a later cycle not rated yet needs the
     * earlier cycles, and those entries are looked up together in one query.
     */
    private Map<Long, Integer> ratings(Long owner, Collection<ConsumptionCycle> latest) {
        Map<Long, Integer> ratings = new HashMap<>();
        List<Long> earlier = new ArrayList<>();
        for (ConsumptionCycle c : latest) {
            if (c.getRating() != null) ratings.put(c.getEntryId(), c.getRating());
            else if (c.getNumber() > 1) earlier.add(c.getEntryId());
        }
        if (!earlier.isEmpty())
            cycles.latestRatings(owner, earlier).forEach(r -> ratings.put(r.entryId(), r.rating()));
        return ratings;
    }

    static LibraryEntryView of(LibraryEntry entry, MediaItem item, ConsumptionCycle cycle, Set<EpisodeRef> watched,
                               Integer rating, int quotes, LocalDate today) {
        EpisodeRef next = null;
        boolean awaiting = false;
        Progress progress;
        switch (item.getType()) {
            case SERIES, ANIME -> {
                EpisodeSchedule schedule = EpisodeSchedule.of(item, today);
                int seen = cycle == null ? 0 : cycle.getWatchedEpisodes();
                progress = new Progress(seen, schedule.releasedTotal(), schedule.total(), null, null, null, null, null, null);
                next = schedule.next(watched).orElse(null);
                awaiting = entry.getStatus() == ConsumptionStatus.IN_PROGRESS && schedule.awaitingRelease(seen);
            }
            case GAME -> progress = new Progress(null, null, null, cycle == null ? 0 : cycle.getMinutesPlayed(),
                null, null, null, null, null);
            case BOOK -> {
                Integer total = cycle == null ? item.getPageCount() : cycle.getTotalPages();
                int page = cycle == null ? 0 : cycle.getCurrentPage();
                progress = new Progress(null, null, null, null, page, total, cycle == null ? 0 : cycle.getPagesRead(),
                    percent(page, total), null);
            }
            default -> progress = new Progress(null, null, null, null, null, null, null, null, cycle != null && cycle.isWatched());
        }
        return new LibraryEntryView(entry.getId(), entry.getVersion(), summary(item), entry.getStatus(), entry.isFavorite(),
            entry.getPinnedAt(), entry.getLastActivityAt(), entry.getCreatedAt(), cycle == null ? null : cycle(cycle, quotes),
            progress, next, awaiting, rating);
    }

    /** Rounded to the nearest whole percent and capped at 100: page 80 of 336 is 24%. */
    static Integer percent(int page, Integer total) {
        if (total == null || total <= 0) return null;
        return (int) Math.min(100, Math.round(page * 100.0 / total));
    }

    static boolean episodic(MediaItem item) {
        return item.getType() == MediaType.SERIES || item.getType() == MediaType.ANIME;
    }

    /** A page of at most {@value #PAGE_MAX} rows whose offset still fits a query offset. */
    static PageRequest pageRequest(int page, int size) {
        if (page < 0 || size < 1 || size > PAGE_MAX || (long) page * size > Integer.MAX_VALUE)
            throw new WorkDomainException("INVALID_REQUEST", "page", "Paginação inválida (size: 1–" + PAGE_MAX + ").");
        return PageRequest.of(page, size);
    }

    static LocalDate today(Clock clock) {
        return LocalDate.now(clock.withZone(ProductClockConfiguration.ZONE));
    }

    static Item summary(MediaItem m) {
        return new Item(m.getId(), m.getType(), m.getTitle(), m.getOriginalTitle(), m.getReleaseYear(), m.getReleaseDate(),
            m.images(), m.getRuntimeMinutes(), m.getPageCount(), m.getPlatforms());
    }

    private static Cycle cycle(ConsumptionCycle c, int quotes) {
        return new Cycle(c.getId(), c.getVersion(), c.getNumber(), c.getStatus(), c.getStartedOn(), c.getFinishedOn(),
            c.getRating(), c.getNotes(), c.getPlatform(), c.getCompletionType(), c.getTotalPages(), c.getMinutesPlayed(), quotes);
    }

    static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Item da biblioteca não encontrado.");
    }
}
