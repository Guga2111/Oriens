package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.ConsumptionCycleRepository.ClosedDay;
import com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository.BacklogChange;
import com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository.FlowDay;
import com.oriens.oriens_api.entertainment.application.LibraryEntryRepository.GenreSet;
import com.oriens.oriens_api.entertainment.application.LibrarySummaryView.*;
import com.oriens.oriens_api.entertainment.application.SummaryPeriod.Window;
import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entertainment.domain.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

/**
 * The Resumo of one account, read in a fixed number of queries filtered by the owner: per-day sums of the records,
 * per-day counts of the closed cycles, per-day changes of the backlog, entries per list of genres and cycles per
 * revisited entry (SQL GROUP BY), folded here into the window, the previous window and the timelines.
 */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LibrarySummary {
    static final int CONTINUE_MAX = 8;
    static final int UPCOMING_MAX = 4;
    static final int ACTIVITY_MAX = 12;
    static final int REVISITED_MAX = 4;

    private final LibraryViews views;
    private final LibraryEntryRepository entries;
    private final ConsumptionCycleRepository cycles;
    private final ConsumptionRecordRepository records;
    private final MediaItemRepository items;
    private final Clock clock;

    public LibrarySummaryView summary(Long owner, SummaryPeriod period) {
        LocalDate today = LibraryViews.today(clock);
        Window window = period.window(today);
        Window before = period.previous(today);
        LocalDate from = before == null ? window.from() : before.from();
        List<FlowDay> flow = records.flow(owner, from, today);
        List<ClosedDay> closed = cycles.closed(owner, from, today);
        Map<ConsumptionStatus, Long> stock = entries.countByStatus(owner).stream()
            .collect(toMap(LibraryEntryRepository.StatusCount::status, LibraryEntryRepository.StatusCount::entries));

        List<ClosedDay> closedNow = closed.stream().filter(c -> window.contains(c.day())).toList();
        return new LibrarySummaryView(period, window.from(), window.to(),
            Math.toIntExact(stock.getOrDefault(ConsumptionStatus.IN_PROGRESS, 0L)),
            Math.toIntExact(stock.getOrDefault(ConsumptionStatus.PLANNED, 0L)),
            indicators(flow, closed, window),
            before == null ? null : new Comparison(before.from(), before.to(), indicators(flow, closed, before)),
            timeline(period, window, flow, closedNow), completedByType(closedNow), ratings(closedNow),
            continueItems(owner, today), upcoming(owner, today), activity(owner),
            genres(entries.consumedGenres(owner, window.from(), window.to())),
            backlogTimeline(period, window, records.backlogChanges(owner, ProductClockConfiguration.ZONE.getId())),
            revisited(owner, window));
    }

    /** Shared genres of the entries consumed in the window, most entries first; an entry counts once per genre. */
    static List<GenreCount> genres(List<GenreSet> sets) {
        Map<MediaGenre, Long> byGenre = new EnumMap<>(MediaGenre.class);
        for (GenreSet set : sets)
            for (MediaGenre genre : MediaGenre.of(set.genres())) byGenre.merge(genre, set.entries(), Long::sum);
        return byGenre.entrySet().stream()
            .sorted(Map.Entry.<MediaGenre, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
            .map(e -> new GenreCount(e.getKey(), e.getKey().label(), Math.toIntExact(e.getValue()))).toList();
    }

    /**
     * Entries planned at the end of each day of the month or month of the year up to today; for the whole history, of
     * each year from the first change of the backlog. {@code changes} come oldest first.
     */
    static List<BacklogPoint> backlogTimeline(SummaryPeriod period, Window window, List<BacklogChange> changes) {
        LocalDate first = window.from();
        if (period == SummaryPeriod.ALL)
            first = changes.isEmpty() || changes.get(0).getDay().isAfter(window.to()) ? window.to() : changes.get(0).getDay();
        List<BacklogPoint> points = new ArrayList<>();
        long planned = 0;
        int next = 0;
        for (LocalDate start = period.bucket(first); !start.isAfter(window.to()); start = start.plus(1, period.step)) {
            LocalDate end = start.plus(1, period.step).minusDays(1);
            LocalDate cut = end.isAfter(window.to()) ? window.to() : end;
            for (; next < changes.size() && !changes.get(next).getDay().isAfter(cut); next++) planned += changes.get(next).getDelta();
            points.add(new BacklogPoint(start, Math.toIntExact(planned)));
        }
        return points;
    }

    private List<Revisited> revisited(Long owner, Window window) {
        return cycles.revisited(owner, window.from(), window.to(), PageRequest.of(0, REVISITED_MAX)).stream()
            .map(r -> new Revisited(r.entryId(), LibraryViews.summary(r.item()), Math.toIntExact(r.cycles()))).toList();
    }

    /** The indicators of the records and closed cycles dated inside the window. */
    static Indicators indicators(List<FlowDay> flow, List<ClosedDay> closed, Window window) {
        long episodes = 0, watched = 0, played = 0, pages = 0;
        for (FlowDay day : flow) {
            if (!window.contains(day.day())) continue;
            episodes += day.episodes();
            watched += day.watchedMinutes();
            played += day.playedMinutes();
            pages += day.pagesRead();
        }
        long completed = 0, dropped = 0, rated = 0, ratingSum = 0;
        for (ClosedDay c : closed) {
            if (!window.contains(c.day())) continue;
            if (c.status() == ConsumptionStatus.DROPPED) { dropped += c.cycles(); continue; }
            completed += c.cycles();
            if (c.rating() != null) { rated += c.cycles(); ratingSum += c.rating() * c.cycles(); }
        }
        BigDecimal average = rated == 0 ? null : BigDecimal.valueOf(ratingSum).divide(BigDecimal.valueOf(rated), 1, RoundingMode.HALF_UP);
        Integer rate = completed + dropped == 0 ? null : (int) Math.round(completed * 100.0 / (completed + dropped));
        return new Indicators(Math.toIntExact(completed), Math.toIntExact(dropped), Math.toIntExact(rated), watched, played, pages,
            Math.toIntExact(episodes), average, rate);
    }

    /**
     * One point per day of the month or month of the year up to today; for the whole history, one per year from the
     * first year with a record or a closed cycle.
     */
    static List<Point> timeline(SummaryPeriod period, Window window, List<FlowDay> flow, List<ClosedDay> closed) {
        LocalDate first = period.bucket(period == SummaryPeriod.ALL
            ? Stream.concat(flow.stream().map(FlowDay::day), closed.stream().map(ClosedDay::day))
                .filter(window::contains).min(Comparator.naturalOrder()).orElse(window.to())
            : window.from());
        Map<LocalDate, long[]> sums = new TreeMap<>();
        for (LocalDate start = first; !start.isAfter(window.to()); start = start.plus(1, period.step)) sums.put(start, new long[5]);
        for (FlowDay day : flow) {
            long[] point = window.contains(day.day()) ? sums.get(period.bucket(day.day())) : null;
            if (point == null) continue;
            point[1] += day.watchedMinutes();
            point[2] += day.playedMinutes();
            point[3] += day.pagesRead();
            point[4] += day.episodes();
        }
        for (ClosedDay c : closed) {
            if (c.status() == ConsumptionStatus.COMPLETED) sums.get(period.bucket(c.day()))[0] += c.cycles();
        }
        return sums.entrySet().stream().map(e -> new Point(e.getKey(), Math.toIntExact(e.getValue()[0]), e.getValue()[1],
            e.getValue()[2], e.getValue()[3], Math.toIntExact(e.getValue()[4]))).toList();
    }

    static List<TypeCount> completedByType(List<ClosedDay> closed) {
        Map<MediaType, Long> byType = closed.stream().filter(c -> c.status() == ConsumptionStatus.COMPLETED)
            .collect(groupingBy(ClosedDay::type, () -> new EnumMap<>(MediaType.class), summingLong(ClosedDay::cycles)));
        return byType.entrySet().stream().map(e -> new TypeCount(e.getKey(), Math.toIntExact(e.getValue()))).toList();
    }

    static List<RatingCount> ratings(List<ClosedDay> closed) {
        Map<Integer, Map<MediaType, Long>> byRating = closed.stream()
            .filter(c -> c.status() == ConsumptionStatus.COMPLETED && c.rating() != null)
            .collect(groupingBy(ClosedDay::rating, TreeMap::new,
                groupingBy(ClosedDay::type, () -> new EnumMap<>(MediaType.class), summingLong(ClosedDay::cycles))));
        return byRating.entrySet().stream().flatMap(r -> r.getValue().entrySet().stream()
            .map(t -> new RatingCount(r.getKey(), t.getKey(), Math.toIntExact(t.getValue())))).toList();
    }

    /** Up to 8 entries in progress, pinned first (most recently pinned on top), then by the latest record. */
    private List<ContinueItem> continueItems(Long owner, LocalDate today) {
        LibraryFilter going = new LibraryFilter(null, List.of(ConsumptionStatus.IN_PROGRESS), false, false, null, null, null, null,
            null, null, null, null, null, LibrarySort.ACTIVITY, null);
        List<LibraryEntryView> shown = views.page(owner, going, 0, CONTINUE_MAX).content();
        Set<Long> awaiting = shown.stream().filter(LibraryEntryView::awaitingRelease).map(e -> e.item().id()).collect(toSet());
        Map<Long, MediaItem> media = awaiting.isEmpty() ? Map.of() : items.findAllById(awaiting).stream()
            .collect(toMap(MediaItem::getId, Function.identity()));
        List<Long> games = shown.stream().filter(e -> e.item().type() == MediaType.GAME && e.cycle() != null)
            .map(e -> e.cycle().id()).toList();
        Map<Long, ConsumptionRecord> lastSession = new HashMap<>();
        if (!games.isEmpty()) records.gameSessions(owner, games).forEach(r -> lastSession.putIfAbsent(r.getCycleId(), r));
        return shown.stream().map(e -> {
            Optional<EpisodeSchedule.Upcoming> next = Optional.ofNullable(media.get(e.item().id()))
                .flatMap(m -> EpisodeSchedule.of(m, today).upcoming());
            ConsumptionRecord session = e.cycle() == null ? null : lastSession.get(e.cycle().id());
            return new ContinueItem(e, next.map(EpisodeSchedule.Upcoming::episode).orElse(null),
                next.map(EpisodeSchedule.Upcoming::airDate).orElse(null),
                session == null ? null : new LastSession(session.getMinutes(), session.getPlatform(), session.getOccurredOn()));
        }).toList();
    }

    /**
     * The next releases of the planned and in-progress entries: the next dated episode of a series or anime in progress,
     * otherwise the item's release date when it is after today. Soonest first, up to 4.
     */
    private List<Upcoming> upcoming(Long owner, LocalDate today) {
        return entries.withReleaseAhead(owner, today).stream().map(t -> {
            MediaItem m = t.item();
            if (LibraryViews.episodic(m) && t.status() == ConsumptionStatus.IN_PROGRESS)
                return EpisodeSchedule.of(m, today).upcoming()
                    .map(u -> new Upcoming(t.entryId(), LibraryViews.summary(m), u.airDate(), u.episode())).orElse(null);
            return m.getReleaseDate() != null && m.getReleaseDate().isAfter(today)
                ? new Upcoming(t.entryId(), LibraryViews.summary(m), m.getReleaseDate(), null) : null;
        }).filter(Objects::nonNull)
            .sorted(Comparator.comparing(Upcoming::date).thenComparing(u -> u.item().title()).thenComparing(Upcoming::entryId))
            .limit(UPCOMING_MAX).toList();
    }

    private List<Activity> activity(Long owner) {
        return records.recent(owner, PageRequest.of(0, ACTIVITY_MAX)).stream()
            .map(r -> new Activity(r.entryId(), LibraryViews.summary(r.item()), LibraryEntryView.Event.of(r.record()))).toList();
    }
}
