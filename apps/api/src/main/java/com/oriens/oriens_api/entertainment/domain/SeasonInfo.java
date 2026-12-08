package com.oriens.oriens_api.entertainment.domain;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

/** Season structure of a series or anime: episodes in total, episodes already aired and the next air date. */
public record SeasonInfo(int number, Integer episodeCount, Integer releasedCount, LocalDate nextEpisodeDate) {
    /**
     * The structure on {@code today} from the season's episodes. Released episodes run from the first one up to the
     * first that is not released (future or undated), since a released episode is one within the released count.
     */
    public static SeasonInfo of(int number, Integer announced, List<EpisodeInfo> episodes, LocalDate today) {
        List<EpisodeInfo> ordered = episodes.stream().sorted(Comparator.comparingInt(EpisodeInfo::number)).toList();
        int released = 0;
        while (released < ordered.size() && ordered.get(released).releasedBy(today)) released++;
        LocalDate next = ordered.stream().map(EpisodeInfo::airDate).filter(Objects::nonNull)
            .filter(d -> d.isAfter(today)).min(Comparator.naturalOrder()).orElse(null);
        int count = Math.max(ordered.size(), announced == null ? 0 : announced);
        return new SeasonInfo(number, count, released, next);
    }
}
