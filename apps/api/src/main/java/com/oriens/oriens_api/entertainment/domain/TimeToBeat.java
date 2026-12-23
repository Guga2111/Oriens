package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The source's average time to finish a game, in minutes: the main story without extras, and 100%. Either is null
 * when the source does not have it. A reference only, never a share of the hours played nor a runtime.
 */
@Schema(name = "EntertainmentTimeToBeat")
public record TimeToBeat(@Schema(nullable = true) Integer mainStoryMinutes, @Schema(nullable = true) Integer completionMinutes) {
    public static final TimeToBeat NONE = new TimeToBeat(null, null);
}
