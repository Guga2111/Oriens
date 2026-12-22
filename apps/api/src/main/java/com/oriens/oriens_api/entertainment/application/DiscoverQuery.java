package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaGenre;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.Set;

/**
 * One page of discovery for one type, already checked against its source's capabilities (CatalogDiscovery). Every
 * value is an Oriens enum or a bounded number: an adapter turns each one into its source's parameter through its own
 * table, so nothing the client typed reaches a source URL or query. {@code ratingMin}/{@code ratingMax} use the 0–10
 * scale and {@code runtimeMin}/{@code runtimeMax} minutes; a bound left null does not filter. {@code page} starts at 1.
 */
public record DiscoverQuery(MediaType type, Set<MediaGenre> genres, Decade decade, Set<AgeRating> ageRatings,
                            Set<Platform> platforms, BigDecimal ratingMin, BigDecimal ratingMax, Integer runtimeMin,
                            Integer runtimeMax, Order order, Sort.Direction direction, int page) {
    public DiscoverQuery {
        genres = genres == null || genres.isEmpty() ? Set.of() : Set.copyOf(EnumSet.copyOf(genres));
        ageRatings = ageRatings == null || ageRatings.isEmpty() ? Set.of() : Set.copyOf(EnumSet.copyOf(ageRatings));
        platforms = platforms == null || platforms.isEmpty() ? Set.of() : Set.copyOf(EnumSet.copyOf(platforms));
    }

    public boolean ascending() {
        return direction == Sort.Direction.ASC;
    }

    /** What a source can order by. Google Books only knows relevance and newest. */
    @Schema(name = "EntertainmentDiscoverOrder")
    public enum Order { POPULARITY, RATING, RELEASE, TITLE, RELEVANCE }

    /** Release decades; {@code EARLIER} is anything before 1990. Bounds are inclusive years. */
    @Schema(name = "EntertainmentDiscoverDecade")
    public enum Decade {
        DECADE_2020(2020, 2029), DECADE_2010(2010, 2019), DECADE_2000(2000, 2009), DECADE_1990(1990, 1999),
        EARLIER(null, 1989);

        private final Integer firstYear;
        private final int lastYear;

        Decade(Integer firstYear, int lastYear) {
            this.firstYear = firstYear;
            this.lastYear = lastYear;
        }

        /** The first year, or null when the decade has no lower bound. */
        public Integer firstYear() { return firstYear; }

        public int lastYear() { return lastYear; }
    }

    /** Brazilian age ratings (classificação indicativa), as TMDB lists them for BR. */
    @Schema(name = "EntertainmentAgeRating")
    public enum AgeRating {
        L("L"), AGE_10("10"), AGE_12("12"), AGE_14("14"), AGE_16("16"), AGE_18("18");

        private final String code;

        AgeRating(String code) { this.code = code; }

        public String code() { return code; }
    }

    /** The game platforms discovery filters by. */
    @Schema(name = "EntertainmentGamePlatform")
    public enum Platform { PC, PLAYSTATION_5, XBOX_SERIES, NINTENDO_SWITCH_2 }
}
