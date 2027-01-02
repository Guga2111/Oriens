package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/** Which sets of an exercise of a routine are drop sets, each with this many reductions. */
@Embeddable
public record DropPlan(@Enumerated(EnumType.STRING) @Column(name = "drop_sets", length = 4) Target sets,
                       @Column(name = "drop_count") Integer drops) {
    @Schema(name = "HealthDropPlanTarget")
    public enum Target { LAST, ALL }

    /** How many reductions the set at this index has, of an exercise with this many. */
    public int dropsAt(int index, int total) {
        return sets == Target.ALL || index == total - 1 ? drops : 0;
    }
}
