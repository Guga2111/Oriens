package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.EpisodeRef;
import com.oriens.oriens_api.entertainment.domain.MediaGenre;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * The Resumo of one account. Flow figures count the records and closed cycles dated inside the window; in progress
 * and backlog are the library now. Dates are product dates (America/Recife).
 */
@Schema(name = "EntertainmentSummary")
public record LibrarySummaryView(
    SummaryPeriod period, LocalDate from, LocalDate to, int inProgress, int backlog, Indicators indicators,
    Comparison previous, List<Point> timeline, List<TypeCount> completedByType, List<RatingCount> ratings,
    List<ContinueItem> continueItems, List<Upcoming> upcoming, List<Activity> activity, List<GenreCount> genres,
    List<BacklogPoint> backlogTimeline, List<Revisited> revisited
) {
    /**
     * Watched minutes add each movie watch and each episode at the item's runtime, when the source knows it. The
     * average rating (one decimal) reads the completed cycles with a rating; the completion rate (whole percent) is
     * completed ÷ (completed + dropped) among the cycles closed in the window. Both are null without data.
     */
    @Schema(name = "EntertainmentSummaryIndicators")
    public record Indicators(int completed, int dropped, int rated, long watchedMinutes, long playedMinutes, long pagesRead,
                             int episodes, BigDecimal averageRating, Integer completionRate) {}

    /** The same indicators over the same days of the previous month or year. */
    @Schema(name = "EntertainmentSummaryComparison")
    public record Comparison(LocalDate from, LocalDate to, Indicators indicators) {}

    /** One point of the timeline, starting on {@code start}: a day, a month or a year. */
    @Schema(name = "EntertainmentSummaryPoint")
    public record Point(LocalDate start, int completed, long watchedMinutes, long playedMinutes, long pagesRead, int episodes) {}

    @Schema(name = "EntertainmentSummaryTypeCount")
    public record TypeCount(MediaType type, int count) {}

    /** Completed cycles of the window with this rating, by type. */
    @Schema(name = "EntertainmentSummaryRatingCount")
    public record RatingCount(int rating, MediaType type, int count) {}

    /**
     * An entry in progress with what the card shows next: the next dated episode when it awaits a release, and the
     * latest game session.
     */
    @Schema(name = "EntertainmentContinueItem")
    public record ContinueItem(LibraryEntryView entry, EpisodeRef upcomingEpisode, LocalDate upcomingOn, LastSession lastSession) {}

    @Schema(name = "EntertainmentLastSession")
    public record LastSession(int minutes, String platform, LocalDate playedOn) {}

    /** A planned or in-progress entry with a release after today: a premiere, or the next episode when one is set. */
    @Schema(name = "EntertainmentUpcoming")
    public record Upcoming(Long entryId, LibraryEntryView.Item item, LocalDate date, EpisodeRef episode) {}

    /** One of the latest records of the account, with the entry and item it belongs to. */
    @Schema(name = "EntertainmentActivity")
    public record Activity(Long entryId, LibraryEntryView.Item item, LibraryEntryView.Event record) {}

    /**
     * Entries consumed in the window (a progress record, or a cycle completed) with this genre, shared by the sources
     * and labelled in pt-BR; most entries first. An entry counts once in each of its genres.
     */
    @Schema(name = "EntertainmentSummaryGenreCount")
    public record GenreCount(MediaGenre genre, String label, int entries) {}

    /**
     * Entries planned at the end of one point of the timeline (a day, a month or a year starting on {@code start}),
     * or today for the current point, read from the STATUS records.
     */
    @Schema(name = "EntertainmentSummaryBacklogPoint")
    public record BacklogPoint(LocalDate start, int planned) {}

    /** An entry with a revisit (cycle 2 on) started in the window, with how many cycles it has in all. */
    @Schema(name = "EntertainmentSummaryRevisited")
    public record Revisited(Long entryId, LibraryEntryView.Item item, int cycles) {}
}
