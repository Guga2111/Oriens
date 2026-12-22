package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.LibraryEntryView.Item;
import com.oriens.oriens_api.entertainment.application.LibraryPickView.*;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Collator;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Escolher o que consumir over the owner's library, read only from the stored snapshot and tracking: no source is called.
 * The owner's entries load in a fixed number of queries and the filters run here, since the duration of a series depends
 * on the episodes already watched. The draw is uniform among the eligible entries outside {@code exclude}.
 */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LibraryPick {
    static final int EXCLUDE_MAX = 20;
    static final int PREVIEW_MAX = 3;
    static final int REEL_MAX = 12;
    private static final Sort ACTIVITY = Sort.by(Sort.Order.desc("pinnedAt").nullsLast(), Sort.Order.desc("lastActivityAt"),
        Sort.Order.desc("id"));

    private final LibraryEntryRepository entries;
    private final LibraryViews views;
    private final CollectionRepository collections;
    private final CollectionItemRepository collectionItems;

    /** An entry as the filters read it: its view, the item's genres and rating, and the duration of what comes next. */
    record Candidate(LibraryEntryView view, List<String> genres, BigDecimal rating, Integer minutes, EpisodeRef episode) {
        static Candidate of(LibraryEntryView view, MediaItem item) {
            EpisodeRef episode = null;
            Integer minutes = switch (item.getType()) {
                case MOVIE -> item.getRuntimeMinutes();
                case SERIES, ANIME -> {
                    episode = view.nextEpisode();
                    Integer watched = view.progress().watchedEpisodes();
                    // Started and nothing released left to watch: no next episode, so no duration.
                    yield episode == null && watched != null && watched > 0 ? null : item.getRuntimeMinutes();
                }
                case GAME, BOOK -> null;
            };
            return new Candidate(view, item.getGenres(), item.getExternalRating(), minutes, episode);
        }

        MediaType type() { return view.item().type(); }

        boolean passes(PickFilter f) {
            if (!f.types().isEmpty() && !f.types().contains(type())) return false;
            if (!f.statuses().contains(view.status())) return false;
            if (!f.genres().isEmpty() && genres.stream().noneMatch(f.genres()::contains)) return false;
            if (!f.platforms().isEmpty() && type() == MediaType.GAME
                && view.item().platforms().stream().noneMatch(f.platforms()::contains)) return false;
            return rated(f.minRating()) && released(f.yearFrom(), f.yearTo())
                && (f.maxMinutes() == null || minutes != null && minutes <= f.maxMinutes());
        }

        /** A minimum of zero is any rating; above it, an item without a rating fails. */
        private boolean rated(BigDecimal min) {
            return min == null || min.signum() == 0 || rating != null && rating.compareTo(min) >= 0;
        }

        /** With a year bound, an item without a year fails. */
        private boolean released(Integer from, Integer to) {
            Integer year = view.item().releaseYear();
            if (from == null && to == null) return true;
            return year != null && (from == null || year >= from) && (to == null || year <= to);
        }
    }

    public Pool pool(Long owner, PickFilter filter) {
        List<ConsumptionStatus> loaded = loadedStatuses(filter);
        List<Candidate> all = candidates(owner, loaded, filter.collectionId());
        List<Candidate> eligible = all.stream().filter(c -> c.passes(filter)).toList();
        Collator collator = Collator.getInstance(Locale.forLanguageTag("pt-BR"));
        List<TypeCount> types = Arrays.stream(MediaType.values())
            .map(t -> new TypeCount(t, count(all, filter.withTypes(List.of(t))))).toList();
        List<StatusCount> statuses = loaded.stream()
            .map(s -> new StatusCount(s, count(all, filter.withStatuses(List.of(s))))).toList();
        List<ValueCount> genres = values(all, filter, c -> c.genres().stream(), collator)
            .map(g -> new ValueCount(g, count(all, filter.withGenres(List.of(g))))).toList();
        List<ValueCount> platforms = values(all, filter, c -> c.type() == MediaType.GAME ? c.view().item().platforms().stream() : Stream.empty(), collator)
            .map(p -> new ValueCount(p, count(all, filter.withPlatforms(List.of(p))))).toList();
        return new Pool(eligible.size(), eligible.stream().limit(PREVIEW_MAX).map(c -> c.view().item()).toList(),
            types, statuses, genres, platforms);
    }

    /** {@code exclude} holds the entries drawn last in the session; ids of other accounts simply match nothing. */
    public Pick pick(Long owner, PickFilter filter, List<Long> exclude) {
        if (exclude != null && exclude.size() > EXCLUDE_MAX)
            throw new WorkDomainException("INVALID_REQUEST", "exclude", "Envie até " + EXCLUDE_MAX + " itens já sorteados.");
        List<Candidate> eligible = candidates(owner, filter.statuses(), filter.collectionId()).stream()
            .filter(c -> c.passes(filter)).toList();
        Set<Long> drawn = exclude == null ? Set.of() : exclude.stream().filter(Objects::nonNull).collect(Collectors.toSet());
        return draw(eligible, drawn, ThreadLocalRandom.current());
    }

    /**
     * Uniform among the eligible entries outside {@code exclude}. When the exclusions leave none, the draw repeats one of
     * the eligible entries and says so.
     */
    static Pick draw(List<Candidate> eligible, Set<Long> exclude, Random random) {
        if (eligible.isEmpty()) return new Pick(null, null, null, false, 0, List.of());
        List<Candidate> fresh = eligible.stream().filter(c -> !exclude.contains(c.view().id())).toList();
        boolean repeated = fresh.isEmpty();
        List<Candidate> pool = repeated ? eligible : fresh;
        Candidate drawn = pool.get(random.nextInt(pool.size()));
        List<Item> reel = new ArrayList<>(eligible.stream().filter(c -> c != drawn).map(c -> c.view().item()).toList());
        Collections.shuffle(reel, random);
        return new Pick(drawn.view(), drawn.minutes(), drawn.episode(), repeated, eligible.size(),
            List.copyOf(reel.subList(0, Math.min(REEL_MAX, reel.size()))));
    }

    /**
     * The statuses the pool reads: the chosen ones plus planned and in progress, whose chips always show a count. The
     * finished history, which only grows, is read only when asked for.
     */
    static List<ConsumptionStatus> loadedStatuses(PickFilter filter) {
        return Arrays.stream(ConsumptionStatus.values())
            .filter(s -> PickFilter.DEFAULT_STATUSES.contains(s) || filter.statuses().contains(s)).toList();
    }

    /**
     * The owner's entries in these statuses with their items, pinned first and then the latest activity; with a
     * collection, only its entries. Another account's collection is 404, like a missing one.
     */
    private List<Candidate> candidates(Long owner, Collection<ConsumptionStatus> statuses, Long collectionId) {
        List<LibraryEntry> owned = entries.findByUserIdAndStatusIn(owner, statuses, ACTIVITY);
        if (collectionId != null) {
            if (!collections.existsByIdAndUserId(collectionId, owner)) throw CollectionViews.missing();
            Set<Long> inCollection = Set.copyOf(collectionItems.entryIdsOf(collectionId, owner));
            owned = owned.stream().filter(e -> inCollection.contains(e.getId())).toList();
        }
        if (owned.isEmpty()) return List.of();
        Map<Long, MediaItem> media = views.media(owned);
        Map<Long, MediaItem> byEntry = new HashMap<>();
        owned.forEach(e -> byEntry.put(e.getId(), media.get(e.getMediaItemId())));
        return views.views(owner, owned, media).stream().map(v -> Candidate.of(v, byEntry.get(v.id()))).toList();
    }

    private static int count(List<Candidate> all, PickFilter filter) {
        return (int) all.stream().filter(c -> c.passes(filter)).count();
    }

    /** The options of one chip group: the values found among the entries in the chosen statuses, in pt-BR order. */
    private static Stream<String> values(List<Candidate> all, PickFilter filter, Function<Candidate, Stream<String>> of,
                                         Collator collator) {
        Predicate<Candidate> inStatus = c -> filter.statuses().contains(c.view().status());
        Set<String> found = new TreeSet<>(collator);
        all.stream().filter(inStatus).flatMap(of).forEach(found::add);
        return found.stream();
    }
}
