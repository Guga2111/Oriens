package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * A library entry with its item summary, latest cycle and derived progress. {@code version} goes to the next
 * If-Match on the entry; {@code cycle.version} to the next If-Match on the cycle. {@code rating} is the card's rating:
 * the one of the most recent cycle that has a rating, so a rewatch not rated yet keeps showing the previous one.
 */
@Schema(name = "EntertainmentLibraryEntry")
public record LibraryEntryView(
    Long id, long version, Item item, ConsumptionStatus status, boolean favorite, Instant pinnedAt,
    Instant lastActivityAt, Instant createdAt, Cycle cycle, Progress progress, EpisodeRef nextEpisode, boolean awaitingRelease,
    Integer rating
) {
    @Schema(name = "EntertainmentLibraryItem")
    public record Item(Long id, MediaType type, String title, String originalTitle, Integer releaseYear,
                       LocalDate releaseDate, ImageSet images, Integer runtimeMinutes, Integer pageCount,
                       List<String> platforms) {}

    /**
     * One cycle; {@code minutesPlayed} is the game time of this cycle alone (zero for other types) and {@code quotes}
     * how many quotes a reading cycle holds, all erased when the cycle is discarded.
     */
    @Schema(name = "EntertainmentConsumptionCycle")
    public record Cycle(Long id, long version, int number, ConsumptionStatus status, LocalDate startedOn,
                        LocalDate finishedOn, Integer rating, String notes, String platform,
                        CompletionType completionType, Integer totalPages, int minutesPlayed, int quotes) {}

    /**
     * Only the fields of the item's type are set. Series and anime: episodes watched, released and known, specials
     * excluded. Game: minutes played, never a percentage. Book: highest page, total pages of the cycle, pages read and
     * the rounded percentage. Movie: watched.
     */
    @Schema(name = "EntertainmentProgress")
    public record Progress(Integer watchedEpisodes, Integer releasedEpisodes, Integer totalEpisodes, Integer minutesPlayed,
                           Integer currentPage, Integer totalPages, Integer pagesRead, Integer percent, Boolean watched) {}

    @Schema(name = "EntertainmentConsumptionRecord")
    public record Event(Long id, RecordType type, LocalDate occurredOn, Integer season, Integer episode, Integer minutes,
                         String platform, Integer startPage, Integer endPage, ConsumptionStatus fromStatus,
                         ConsumptionStatus toStatus, Integer rating, Instant createdAt) {
        static Event of(ConsumptionRecord r) {
            return new Event(r.getId(), r.getType(), r.getOccurredOn(), r.getSeason(), r.getEpisode(), r.getMinutes(),
                r.getPlatform(), r.getStartPage(), r.getEndPage(), r.getFromStatus(), r.getToStatus(), r.getRating(), r.getCreatedAt());
        }
    }

    /**
     * The entry, the full catalog snapshot (with the season structure for the checklist), the latest cycle's records
     * and every cycle of the entry, oldest first, for the Ciclos de consumo comparison.
     */
    @Schema(name = "EntertainmentLibraryEntryDetail")
    public record Detail(LibraryEntryView entry, MediaItemView media, List<Event> records, List<Cycle> cycles) {}
}
