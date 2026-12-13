package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Episode structure of a series or anime on the product's today, read from the snapshot seasons. An episode is
 * released when its number is within the season's released count. Specials (season 0) can be marked but never count
 * in the overall progress, the totals or the next episode. A series still in production at its source expects more
 * episodes even when none is announced yet: it never completes by itself and stays awaiting release once caught up.
 */
public final class EpisodeSchedule {
    private final List<SeasonInfo> seasons;
    private final boolean inProduction;
    private final LocalDate today;

    private EpisodeSchedule(List<SeasonInfo> seasons, boolean inProduction, LocalDate today) {
        this.seasons = seasons.stream().sorted(Comparator.comparingInt(SeasonInfo::number)).toList();
        this.inProduction = inProduction;
        this.today = today;
    }

    public static EpisodeSchedule of(List<SeasonInfo> seasons, boolean inProduction, LocalDate today) {
        return new EpisodeSchedule(seasons == null ? List.of() : seasons, inProduction, today);
    }

    public static EpisodeSchedule of(MediaItem item, LocalDate today) {
        return of(item.getSeasons(), item.isInProduction(), today);
    }

    public boolean released(EpisodeRef ref) {
        return ref.episode() >= 1 && seasons.stream().anyMatch(s -> s.number() == ref.season() && ref.episode() <= released(s));
    }

    /** Released episodes outside the specials. */
    public int releasedTotal() {
        return regular().mapToInt(this::released).sum();
    }

    /** Known episodes outside the specials; a season without a count contributes its released episodes. */
    public int total() {
        return regular().mapToInt(this::known).sum();
    }

    /** A known episode is still to come: a next air date after today, or announced episodes not yet released. */
    public boolean hasFutureEpisode() {
        return regular().anyMatch(s -> (s.nextEpisodeDate() != null && s.nextEpisodeDate().isAfter(today)) || known(s) > released(s));
    }

    /** A season's next air date is today or past: the snapshot no longer knows what comes after that episode. */
    public boolean outdated() {
        return seasons.stream().anyMatch(s -> s.nextEpisodeDate() != null && !s.nextEpisodeDate().isAfter(today));
    }

    /** The smallest released, unwatched episode outside the specials. */
    public Optional<EpisodeRef> next(Set<EpisodeRef> watched) {
        return regular().flatMap(s -> IntStream.rangeClosed(1, released(s)).mapToObj(e -> new EpisodeRef(s.number(), e)))
            .filter(e -> !watched.contains(e)).findFirst();
    }

    /** An episode the source has dated after today. */
    public record Upcoming(EpisodeRef episode, LocalDate airDate) {}

    /** The next dated episode outside the specials: the first one after each season's released episodes. */
    public Optional<Upcoming> upcoming() {
        return regular().filter(s -> s.nextEpisodeDate() != null && s.nextEpisodeDate().isAfter(today))
            .map(s -> new Upcoming(new EpisodeRef(s.number(), released(s) + 1), s.nextEpisodeDate()))
            .min(Comparator.comparing(Upcoming::airDate).thenComparing(Upcoming::episode));
    }

    /** Every released episode outside the specials is watched and nothing else is coming: the work is over. */
    public boolean finishedBy(int watchedRegular) {
        int total = total();
        return total > 0 && watchedRegular >= total && !moreToCome();
    }

    /** In progress, caught up with every released episode, and a later one is known or the source still produces it. */
    public boolean awaitingRelease(int watchedRegular) {
        return watchedRegular >= releasedTotal() && moreToCome();
    }

    private boolean moreToCome() {
        return inProduction || hasFutureEpisode();
    }

    private Stream<SeasonInfo> regular() {
        return seasons.stream().filter(s -> s.number() > 0);
    }

    /**
     * The snapshot's released count, plus the next episode once its air date is today or past: a weekly episode is
     * released before the snapshot is refreshed. Never above the season's known count.
     */
    private int released(SeasonInfo s) {
        int released = s.releasedCount() == null ? 0 : Math.max(0, s.releasedCount());
        if (s.nextEpisodeDate() == null || s.nextEpisodeDate().isAfter(today)) return released;
        int cap = s.episodeCount() == null ? released + 1 : Math.max(released, s.episodeCount());
        return Math.min(released + 1, cap);
    }


    private int known(SeasonInfo s) {
        return Math.max(released(s), s.episodeCount() == null ? 0 : s.episodeCount());
    }
}
