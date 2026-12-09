package com.oriens.oriens_api.entertainment.domain;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

/** The Tracking examples of the spec, on the product's today of 20/03/2026. */
class EpisodeScheduleTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 3, 20);

    @Test
    void frierenSecondSeasonIsFiveOfTenAfterUpToFourAndNext() {
        EpisodeSchedule frieren = EpisodeSchedule.of(List.of(new SeasonInfo(1, 10, 10, null)), false, TODAY);
        Set<EpisodeRef> upToFour = episodes(1, 4);

        EpisodeRef next = frieren.next(upToFour).orElseThrow();

        assertThat(next).isEqualTo(new EpisodeRef(1, 5));
        assertThat(frieren.releasedTotal()).isEqualTo(10);
        assertThat(frieren.total()).isEqualTo(10);
        assertThat(frieren.finishedBy(5)).isFalse();
        assertThat(frieren.finishedBy(10)).as("the work is over: the tenth episode completes the cycle").isTrue();
        assertThat(frieren.awaitingRelease(10)).isFalse();
    }

    @Test
    void theUpcomingEpisodeIsTheNinthOnTheTwentySeventhAndNeverASpecial() {
        EpisodeSchedule airing = EpisodeSchedule.of(List.of(new SeasonInfo(0, 3, 2, LocalDate.of(2026, 3, 21)),
            new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 27)), new SeasonInfo(2, 10, 0, LocalDate.of(2026, 9, 1))), false, TODAY);

        assertThat(airing.upcoming()).contains(new EpisodeSchedule.Upcoming(new EpisodeRef(1, 9), LocalDate.of(2026, 3, 27)));
        assertThat(EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 8, TODAY)), false, TODAY).upcoming())
            .as("an episode airing today is released").isEmpty();
    }

    @Test
    void airingSeriesCaughtUpIsAwaitingRelease() {
        EpisodeSchedule airing = EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 27))), false, TODAY);

        assertThat(airing.releasedTotal()).isEqualTo(8);
        assertThat(airing.total()).isEqualTo(12);
        assertThat(airing.awaitingRelease(8)).isTrue();
        assertThat(airing.awaitingRelease(7)).isFalse();
        assertThat(airing.finishedBy(8)).isFalse();
        assertThat(airing.released(new EpisodeRef(1, 8))).isTrue();
        assertThat(airing.released(new EpisodeRef(1, 9))).as("airs on 27/03").isFalse();
        assertThat(airing.next(episodes(1, 8))).isEmpty();
    }

    @Test
    void anAirDateThatIsTodayIsNoLongerInTheFuture() {
        EpisodeSchedule ended = EpisodeSchedule.of(List.of(new SeasonInfo(1, 8, 8, TODAY)), false, TODAY);

        assertThat(ended.hasFutureEpisode()).isFalse();
        assertThat(ended.finishedBy(8)).isTrue();
    }

    @Test
    void anUnmarkedEpisodeIsTheNextOne() {
        EpisodeSchedule series = EpisodeSchedule.of(List.of(new SeasonInfo(1, 10, 10, null)), false, TODAY);
        Set<EpisodeRef> watched = Set.of(new EpisodeRef(1, 1), new EpisodeRef(1, 2), new EpisodeRef(1, 4), new EpisodeRef(1, 5));

        assertThat(series.next(watched)).contains(new EpisodeRef(1, 3));
    }

    @Test
    void specialsAreMarkableButNeverCounted() {
        EpisodeSchedule series = EpisodeSchedule.of(List.of(new SeasonInfo(0, 3, 3, null), new SeasonInfo(1, 2, 2, null),
            new SeasonInfo(2, 4, 1, LocalDate.of(2026, 4, 1))), false, TODAY);

        assertThat(series.released(new EpisodeRef(0, 2))).isTrue();
        assertThat(series.releasedTotal()).isEqualTo(3);
        assertThat(series.total()).isEqualTo(6);
        assertThat(series.next(Set.of())).contains(new EpisodeRef(1, 1));
        assertThat(series.next(Set.of(new EpisodeRef(1, 1), new EpisodeRef(1, 2)))).contains(new EpisodeRef(2, 1));
    }

    @Test
    void unknownEpisodesAreNeitherReleasedNorCounted() {
        EpisodeSchedule series = EpisodeSchedule.of(List.of(new SeasonInfo(1, null, null, null)), false, TODAY);

        assertThat(series.released(new EpisodeRef(1, 1))).isFalse();
        assertThat(series.released(new EpisodeRef(2, 1))).isFalse();
        assertThat(series.total()).isZero();
        assertThat(series.finishedBy(0)).as("no known episode never completes").isFalse();
    }

    @Test
    void theEpisodeOfAPassedNextAirDateIsReleasedBeforeTheSnapshotIsRefreshed() {
        EpisodeSchedule weekly = EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 18))), false, TODAY);

        assertThat(weekly.released(new EpisodeRef(1, 9))).as("aired on 18/03").isTrue();
        assertThat(weekly.released(new EpisodeRef(1, 10))).isFalse();
        assertThat(weekly.releasedTotal()).isEqualTo(9);
        assertThat(weekly.next(episodes(1, 8))).contains(new EpisodeRef(1, 9));
        assertThat(weekly.awaitingRelease(8)).as("episode 9 is on the air").isFalse();
        assertThat(weekly.awaitingRelease(9)).as("10 to 12 are still announced").isTrue();
        assertThat(weekly.outdated()).isTrue();
    }

    @Test
    void aPassedNextAirDateNeverGoesPastTheSeasonsKnownEpisodes() {
        EpisodeSchedule finale = EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 12, LocalDate.of(2026, 3, 18))), false, TODAY);
        EpisodeSchedule lastOne = EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 11, TODAY)), false, TODAY);

        assertThat(finale.releasedTotal()).isEqualTo(12);
        assertThat(finale.released(new EpisodeRef(1, 13))).isFalse();
        assertThat(finale.hasFutureEpisode()).as("a passed date is no longer the future").isFalse();
        assertThat(finale.finishedBy(12)).isTrue();
        assertThat(lastOne.releasedTotal()).as("airs today").isEqualTo(12);
        assertThat(lastOne.finishedBy(12)).isTrue();
        assertThat(EpisodeSchedule.of(List.of(new SeasonInfo(1, 12, 8, LocalDate.of(2026, 3, 27))), false, TODAY).outdated()).isFalse();
    }

    @Test
    void aSeriesInProductionCaughtUpNeverCompletesAndAwaitsRelease() {
        EpisodeSchedule inProduction = EpisodeSchedule.of(List.of(new SeasonInfo(1, 10, 10, null)), true, TODAY);

        assertThat(inProduction.hasFutureEpisode()).as("no episode announced yet").isFalse();
        assertThat(inProduction.finishedBy(10)).isFalse();
        assertThat(inProduction.awaitingRelease(10)).isTrue();
        assertThat(inProduction.awaitingRelease(9)).as("not caught up yet").isFalse();
    }

    @Test
    void seasonFromEpisodesCountsReleasedUpToTheFirstUndatedOrFutureOne() {
        List<EpisodeInfo> episodes = List.of(new EpisodeInfo(1, 2, null, LocalDate.of(2026, 3, 13), null),
            new EpisodeInfo(1, 1, null, LocalDate.of(2026, 3, 6), 24), new EpisodeInfo(1, 3, null, null, null),
            new EpisodeInfo(1, 4, null, LocalDate.of(2026, 3, 27), null), new EpisodeInfo(1, 5, null, LocalDate.of(2026, 3, 20), null));

        assertThat(SeasonInfo.of(1, 6, episodes, TODAY)).isEqualTo(new SeasonInfo(1, 6, 2, LocalDate.of(2026, 3, 27)));
        assertThat(SeasonInfo.of(1, null, List.of(), TODAY)).isEqualTo(new SeasonInfo(1, 0, 0, null));
    }

    private static Set<EpisodeRef> episodes(int season, int upTo) {
        return IntStream.rangeClosed(1, upTo).mapToObj(e -> new EpisodeRef(season, e)).collect(Collectors.toSet());
    }
}
