package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.ConsumptionCycleRepository.ClosedDay;
import com.oriens.oriens_api.entertainment.application.ConsumptionRecordRepository.FlowDay;
import com.oriens.oriens_api.entertainment.application.LibrarySummaryView.*;
import com.oriens.oriens_api.entertainment.application.SummaryPeriod.Window;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** The Resumo's folding of the per-day sums, with the spec's December 2026 example. */
class LibrarySummaryTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);
    private static final Window DECEMBER = SummaryPeriod.MONTH.window(TODAY);

    /** A 120 min movie, 6 episodes of 24 min, game sessions of 90 and 45 min and a 0→24 reading session. */
    private static final List<FlowDay> FLOW = List.of(
        new FlowDay(LocalDate.of(2026, 12, 2), 0, 120, 0, 0),
        new FlowDay(LocalDate.of(2026, 12, 5), 4, 96, 90, 0),
        new FlowDay(LocalDate.of(2026, 12, 6), 2, 48, 45, 24),
        new FlowDay(LocalDate.of(2026, 11, 30), 3, 72, 60, 40));
    /** One cycle completed with rating 8 and one dropped in December; one completed in November. */
    private static final List<ClosedDay> CLOSED = List.of(
        new ClosedDay(LocalDate.of(2026, 12, 2), ConsumptionStatus.COMPLETED, MediaType.MOVIE, 8, 1),
        new ClosedDay(LocalDate.of(2026, 12, 7), ConsumptionStatus.DROPPED, MediaType.GAME, null, 1),
        new ClosedDay(LocalDate.of(2026, 11, 10), ConsumptionStatus.COMPLETED, MediaType.BOOK, 6, 1));

    @Test
    void decemberIsFourHoursTwentyFourWatchedAndFiftyPercentCompletion() {
        Indicators december = LibrarySummary.indicators(FLOW, CLOSED, DECEMBER);

        assertThat(december.watchedMinutes()).as("120 + 6 × 24").isEqualTo(264);
        assertThat(december.playedMinutes()).as("2 h 15 min").isEqualTo(135);
        assertThat(december.pagesRead()).isEqualTo(24);
        assertThat(december.episodes()).isEqualTo(6);
        assertThat(december.completed()).isEqualTo(1);
        assertThat(december.dropped()).isEqualTo(1);
        assertThat(december.averageRating()).isEqualByComparingTo("8.0");
        assertThat(december.completionRate()).as("1 ÷ 2").isEqualTo(50);
    }

    @Test
    void withoutClosedCyclesTheRatingAndTheRateAreUnknown() {
        Indicators empty = LibrarySummary.indicators(List.of(), List.of(), DECEMBER);

        assertThat(empty.averageRating()).isNull();
        assertThat(empty.completionRate()).isNull();
        assertThat(empty.watchedMinutes()).isZero();
    }

    @Test
    void theAverageRatingWeighsEachCycleAndKeepsOneDecimal() {
        List<ClosedDay> rated = List.of(
            new ClosedDay(TODAY, ConsumptionStatus.COMPLETED, MediaType.MOVIE, 9, 2),
            new ClosedDay(TODAY, ConsumptionStatus.COMPLETED, MediaType.ANIME, 8, 1),
            new ClosedDay(TODAY, ConsumptionStatus.COMPLETED, MediaType.BOOK, null, 1),
            new ClosedDay(TODAY, ConsumptionStatus.DROPPED, MediaType.GAME, null, 2));

        Indicators indicators = LibrarySummary.indicators(List.of(), rated, DECEMBER);

        assertThat(indicators.averageRating()).as("(9 + 9 + 8) ÷ 3").isEqualByComparingTo("8.7");
        assertThat(indicators.rated()).isEqualTo(3);
        assertThat(indicators.completionRate()).as("4 of 6").isEqualTo(67);
    }

    @Test
    void theMonthHasOnePointPerDayUpToTodayAndComparesWithTheSameDaysOfNovember() {
        List<Point> timeline = LibrarySummary.timeline(SummaryPeriod.MONTH, DECEMBER, FLOW,
            CLOSED.stream().filter(c -> DECEMBER.contains(c.day())).toList());

        assertThat(timeline).hasSize(20);
        assertThat(timeline.getFirst().start()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(timeline.get(1)).isEqualTo(new Point(LocalDate.of(2026, 12, 2), 1, 120, 0, 0, 0));
        assertThat(timeline.get(4)).isEqualTo(new Point(LocalDate.of(2026, 12, 5), 0, 96, 90, 0, 4));
        assertThat(timeline.getLast().start()).isEqualTo(TODAY);

        Window november = SummaryPeriod.MONTH.previous(TODAY);
        assertThat(november).isEqualTo(new Window(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 20)));
        Indicators before = LibrarySummary.indicators(FLOW, CLOSED, november);
        assertThat(before.completed()).isEqualTo(1);
        assertThat(before.averageRating()).isEqualByComparingTo("6.0");
        assertThat(before.pagesRead()).as("the 30/11 session is after the 20th").isZero();
    }

    @Test
    void theYearGoesByMonthAndTheHistoryByYearFromTheFirstRecord() {
        Window year = SummaryPeriod.YEAR.window(TODAY);
        List<Point> months = LibrarySummary.timeline(SummaryPeriod.YEAR, year, FLOW,
            CLOSED.stream().filter(c -> year.contains(c.day())).toList());
        assertThat(months).hasSize(12);
        assertThat(months.get(10)).isEqualTo(new Point(LocalDate.of(2026, 11, 1), 1, 72, 60, 40, 3));
        assertThat(months.get(11)).isEqualTo(new Point(LocalDate.of(2026, 12, 1), 1, 264, 135, 24, 6));

        Window all = SummaryPeriod.ALL.window(TODAY);
        List<FlowDay> older = List.of(new FlowDay(LocalDate.of(2024, 3, 1), 1, 24, 0, 0));
        List<Point> years = LibrarySummary.timeline(SummaryPeriod.ALL, all, older, List.of());
        assertThat(years).extracting(Point::start)
            .containsExactly(LocalDate.of(2024, 1, 1), LocalDate.of(2025, 1, 1), LocalDate.of(2026, 1, 1));
        assertThat(SummaryPeriod.ALL.previous(TODAY)).isNull();
        assertThat(LibrarySummary.timeline(SummaryPeriod.ALL, all, List.of(), List.of())).extracting(Point::start)
            .containsExactly(LocalDate.of(2026, 1, 1));
    }

    @Test
    void theEndOfAMonthComparesWithTheWholeShorterMonth() {
        assertThat(SummaryPeriod.MONTH.previous(LocalDate.of(2026, 3, 31)))
            .isEqualTo(new Window(LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 28)));
        assertThat(SummaryPeriod.YEAR.previous(LocalDate.of(2028, 2, 29)))
            .isEqualTo(new Window(LocalDate.of(2027, 1, 1), LocalDate.of(2027, 2, 28)));
    }

    @Test
    void typesAndRatingsCountOnlyTheCompletedCycles() {
        List<ClosedDay> december = CLOSED.stream().filter(c -> DECEMBER.contains(c.day())).toList();

        assertThat(LibrarySummary.completedByType(december)).containsExactly(new TypeCount(MediaType.MOVIE, 1));
        assertThat(LibrarySummary.ratings(december)).containsExactly(new RatingCount(8, MediaType.MOVIE, 1));
    }
}
