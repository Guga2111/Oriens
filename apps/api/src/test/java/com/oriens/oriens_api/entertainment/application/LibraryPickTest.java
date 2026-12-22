package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.LibraryEntryView.Item;
import com.oriens.oriens_api.entertainment.application.LibraryEntryView.Progress;
import com.oriens.oriens_api.entertainment.application.LibraryPick.Candidate;
import com.oriens.oriens_api.entertainment.application.LibraryPickView.Pick;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Task #233: the draw rules with the spec's example (movies and anime, up to 60 min, Fantasia). */
class LibraryPickTest {
    private static final ImageSet NO_IMAGES = ImageSet.NONE;
    private static final PickFilter SPEC_EXAMPLE = new PickFilter(List.of(MediaType.MOVIE, MediaType.ANIME), null,
        List.of("Fantasia"), 60, null, null, null, null, null);

    @Test
    void theSpecExampleDropsTheLongMovieAndTheGameAndKeepsFrierenSeasonTwo() {
        Candidate longMovie = candidate(1, MediaType.MOVIE, ConsumptionStatus.PLANNED, List.of("Fantasia"), 140, null);
        Candidate frieren = candidate(2, MediaType.ANIME, ConsumptionStatus.IN_PROGRESS, List.of("Animação", "Fantasia"), 24,
            new EpisodeRef(1, 5));
        Candidate game = candidate(3, MediaType.GAME, ConsumptionStatus.PLANNED, List.of("Fantasia"), null, null);

        assertThat(longMovie.passes(SPEC_EXAMPLE)).as("140 min > 60 min").isFalse();
        assertThat(frieren.passes(SPEC_EXAMPLE)).as("next episode 24 min").isTrue();
        assertThat(game.passes(SPEC_EXAMPLE)).isFalse();
        PickFilter anyType = new PickFilter(null, null, List.of("Fantasia"), 60, null, null, null, null, null);
        assertThat(game.passes(anyType)).as("no estimated duration while the duration filter is on").isFalse();
        PickFilter durationOff = new PickFilter(null, null, List.of("Fantasia"), null, null, null, null, null, null);
        assertThat(game.passes(durationOff)).as("games enter once the duration filter is off").isTrue();
    }

    @Test
    void theDurationIsTheMovieOrTheNextReleasedUnwatchedEpisode() {
        MediaItem movie = item(MediaType.MOVIE, 140, List.of());
        assertThat(Candidate.of(view(1, movie, ConsumptionStatus.PLANNED, 0, null), movie).minutes()).isEqualTo(140);

        MediaItem frieren = item(MediaType.ANIME, 24, List.of(new SeasonInfo(1, 10, 10, null)));
        Candidate going = Candidate.of(view(2, frieren, ConsumptionStatus.IN_PROGRESS, 4, new EpisodeRef(1, 5)), frieren);
        assertThat(going.minutes()).isEqualTo(24);
        assertThat(going.episode()).isEqualTo(new EpisodeRef(1, 5));

        Candidate notStarted = Candidate.of(view(3, frieren, ConsumptionStatus.PLANNED, 0, new EpisodeRef(1, 1)), frieren);
        assertThat(notStarted.minutes()).as("the first episode").isEqualTo(24);
        assertThat(notStarted.episode()).isEqualTo(new EpisodeRef(1, 1));

        Candidate caughtUp = Candidate.of(view(4, frieren, ConsumptionStatus.IN_PROGRESS, 8, null), frieren);
        assertThat(caughtUp.minutes()).as("nothing released left to watch").isNull();

        MediaItem game = item(MediaType.GAME, null, List.of());
        assertThat(Candidate.of(view(5, game, ConsumptionStatus.PLANNED, 0, null), game).minutes()).isNull();
        MediaItem book = item(MediaType.BOOK, null, List.of());
        assertThat(Candidate.of(view(6, book, ConsumptionStatus.PLANNED, 0, null), book).minutes()).isNull();
    }

    @Test
    void theStatusesDefaultToPlannedAndInProgress() {
        Candidate done = candidate(1, MediaType.MOVIE, ConsumptionStatus.COMPLETED, List.of(), 100, null);
        PickFilter none = new PickFilter(null, null, null, null, null, null, null, null, null);
        assertThat(none.statuses()).containsExactly(ConsumptionStatus.PLANNED, ConsumptionStatus.IN_PROGRESS);
        assertThat(done.passes(none)).isFalse();
        assertThat(done.passes(none.withStatuses(List.of(ConsumptionStatus.COMPLETED)))).isTrue();
    }

    @Test
    void ratingYearAndPlatformNarrowTheDraw() {
        Candidate rated = new Candidate(view(1, MediaType.GAME, ConsumptionStatus.PLANNED, 2020, List.of("PC")), List.of(),
            new BigDecimal("8.20"), null, null);
        Candidate unrated = new Candidate(view(2, MediaType.MOVIE, ConsumptionStatus.PLANNED, null, List.of()), List.of(),
            null, 90, null);
        assertThat(rated.passes(filter(new BigDecimal("8"), null, null, null))).isTrue();
        assertThat(rated.passes(filter(new BigDecimal("8.5"), null, null, null))).isFalse();
        assertThat(unrated.passes(filter(new BigDecimal("1"), null, null, null))).isFalse();
        assertThat(unrated.passes(filter(BigDecimal.ZERO, null, null, null))).as("zero is any rating").isTrue();
        assertThat(rated.passes(filter(null, 2020, 2020, null))).isTrue();
        assertThat(rated.passes(filter(null, 2021, null, null))).isFalse();
        assertThat(unrated.passes(filter(null, 1990, null, null))).as("no year fails a year bound").isFalse();
        assertThat(rated.passes(filter(null, null, null, List.of("PlayStation 5")))).isFalse();
        assertThat(rated.passes(filter(null, null, null, List.of("PC")))).isTrue();
        assertThat(unrated.passes(filter(null, null, null, List.of("PlayStation 5")))).as("only games read the platform").isTrue();
    }

    @Test
    void theSameSuggestionDoesNotRepeatRightAwayWhenThereAreOthers() {
        List<Candidate> eligible = IntStream.rangeClosed(1, 3)
            .mapToObj(i -> candidate(i, MediaType.MOVIE, ConsumptionStatus.PLANNED, List.of(), 90, null)).toList();
        Random random = new Random(233);
        Long last = null;
        for (int round = 0; round < 300; round++) {
            Pick pick = LibraryPick.draw(eligible, last == null ? Set.of() : Set.of(last), random);
            assertThat(pick.entry().id()).isNotEqualTo(last);
            assertThat(pick.repeated()).isFalse();
            assertThat(pick.eligible()).isEqualTo(3);
            assertThat(pick.reel()).hasSize(2).noneMatch(i -> i.id().equals(pick.entry().item().id()));
            last = pick.entry().id();
        }
    }

    @Test
    void whenEveryEligibleEntryWasDrawnTheDrawRepeatsOneAndSaysSo() {
        List<Candidate> eligible = List.of(candidate(7, MediaType.MOVIE, ConsumptionStatus.PLANNED, List.of(), 90, null));
        Pick pick = LibraryPick.draw(eligible, Set.of(7L), new Random(1));
        assertThat(pick.entry().id()).isEqualTo(7);
        assertThat(pick.repeated()).isTrue();
        assertThat(pick.reel()).isEmpty();

        Pick none = LibraryPick.draw(List.of(), Set.of(), new Random(1));
        assertThat(none.entry()).isNull();
        assertThat(none.eligible()).isZero();
    }

    @Test
    void theDrawIsUniform() {
        List<Candidate> eligible = IntStream.rangeClosed(1, 4)
            .mapToObj(i -> candidate(i, MediaType.MOVIE, ConsumptionStatus.PLANNED, List.of(), 90, null)).toList();
        Random random = new Random(20261208);
        Map<Long, Integer> hits = new HashMap<>();
        for (int round = 0; round < 8000; round++) hits.merge(LibraryPick.draw(eligible, Set.of(), random).entry().id(), 1, Integer::sum);
        assertThat(hits).hasSize(4);
        assertThat(hits.values()).allSatisfy(n -> assertThat(n).isBetween(1800, 2200));
    }

    @Test
    void thePoolReadsTheFinishedHistoryOnlyWhenAskedFor() {
        PickFilter none = new PickFilter(null, null, null, null, null, null, null, null, null);
        assertThat(LibraryPick.loadedStatuses(none)).containsExactly(ConsumptionStatus.PLANNED, ConsumptionStatus.IN_PROGRESS);
        assertThat(LibraryPick.loadedStatuses(none.withStatuses(List.of(ConsumptionStatus.COMPLETED))))
            .containsExactly(ConsumptionStatus.PLANNED, ConsumptionStatus.IN_PROGRESS, ConsumptionStatus.COMPLETED);
    }

    @Test
    void theFiltersAreValidatedAtTheBoundary() {
        assertThatThrownBy(() -> new PickFilter(null, null, null, 0, null, null, null, null, null)).isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> new PickFilter(null, null, null, null, new BigDecimal("10.5"), null, null, null, null))
            .isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> new PickFilter(null, null, null, null, null, 2020, 2010, null, null)).isInstanceOf(WorkDomainException.class);
        assertThatThrownBy(() -> new PickFilter(null, null, List.of("x".repeat(101)), null, null, null, null, null, null))
            .isInstanceOf(WorkDomainException.class);
    }

    private static PickFilter filter(BigDecimal minRating, Integer yearFrom, Integer yearTo, List<String> platforms) {
        return new PickFilter(null, null, null, null, minRating, yearFrom, yearTo, platforms, null);
    }

    private static Candidate candidate(long id, MediaType type, ConsumptionStatus status, List<String> genres, Integer minutes,
                                       EpisodeRef episode) {
        return new Candidate(view(id, type, status, 2024, List.of()), genres, null, minutes, episode);
    }

    private static LibraryEntryView view(long id, MediaType type, ConsumptionStatus status, Integer year, List<String> platforms) {
        Item item = new Item(id * 10, type, "Obra " + id, null, year, null, NO_IMAGES, null, null, platforms);
        return new LibraryEntryView(id, 0, item, status, false, null, Instant.EPOCH, Instant.EPOCH, null,
            new Progress(null, null, null, null, null, null, null, null, null), null, false, null);
    }

    private static LibraryEntryView view(long id, MediaItem m, ConsumptionStatus status, int watched, EpisodeRef next) {
        boolean episodic = m.getType() == MediaType.SERIES || m.getType() == MediaType.ANIME;
        Progress progress = new Progress(episodic ? watched : null, null, null, null, null, null, null, null, null);
        return new LibraryEntryView(id, 0, LibraryViews.summary(m), status, false, null, Instant.EPOCH, Instant.EPOCH, null,
            progress, next, false, null);
    }

    private static MediaItem item(MediaType type, Integer runtime, List<SeasonInfo> seasons) {
        MediaItem m = new MediaItem(Instant.EPOCH);
        m.refresh(new CatalogItem(new ExternalRef("fake", "x"), type, "Obra", null, null, null, 2024, NO_IMAGES,
            List.of("Fantasia"), null, runtime, seasons, List.of(), null, null, null, false, null, List.of()), Instant.EPOCH);
        return m;
    }
}
