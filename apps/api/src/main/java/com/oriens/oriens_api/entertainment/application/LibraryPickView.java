package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.LibraryEntryView.Item;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.EpisodeRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** Escolher o que consumir: what the filters leave in the draw, and one drawn entry. */
public final class LibraryPickView {
    private LibraryPickView() {}

    /**
     * The entries the filters leave: their count, the first three for the preview (pinned, then the latest activity) and,
     * per option of each chip group, how many entries that option alone would leave with the other filters kept.
     */
    @Schema(name = "EntertainmentPickPool")
    public record Pool(int eligible, List<Item> preview, List<TypeCount> types, List<StatusCount> statuses,
                       List<ValueCount> genres, List<ValueCount> platforms) {}

    @Schema(name = "EntertainmentPickTypeCount")
    public record TypeCount(MediaType type, int count) {}

    @Schema(name = "EntertainmentPickStatusCount")
    public record StatusCount(ConsumptionStatus status, int count) {}

    @Schema(name = "EntertainmentPickValueCount")
    public record ValueCount(String value, int count) {}

    /**
     * The drawn entry, or none when no entry passes. {@code minutes} is the duration the filter read: the movie, or the
     * next released unwatched episode ({@code episode}) of a series or anime; absent for games and books.
     * {@code repeated} marks a draw that had to repeat an excluded entry, since every eligible one was excluded.
     * {@code reel} holds other eligible items, shuffled, for the draw animation.
     */
    @Schema(name = "EntertainmentPick")
    public record Pick(LibraryEntryView entry, Integer minutes, EpisodeRef episode, boolean repeated, int eligible,
                       List<Item> reel) {}
}
