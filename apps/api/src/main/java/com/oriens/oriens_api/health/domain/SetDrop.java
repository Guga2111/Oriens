package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/** A reduction of a drop set, done right after the stage before it and lighter than it. */
@Schema(name = "HealthSetDrop")
public record SetDrop(BigDecimal weightKg, Integer reps) {
    public static final int MAX = 3;
    private static final BigDecimal KEPT = new BigDecimal("0.8");
    private static final BigDecimal PLATE_KG = new BigDecimal("2.5");

    /** In the scale of the weight of a set, so equal weights are equal. */
    public SetDrop {
        weightKg = weightKg == null ? null : weightKg.setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * The reductions to start from: those of the last time and then, for each one missing, 20% less than the stage
     * before it. Without a weight yet, they have none either; from zero there is nothing to reduce to.
     */
    public static List<SetDrop> planned(int count, BigDecimal weightKg, Integer reps, List<SetDrop> last) {
        List<SetDrop> planned = new ArrayList<>();
        SetDrop stage = new SetDrop(weightKg, reps);
        for (int i = 0; i < count; i++) {
            if (i >= last.size() && stage.weightKg() != null && stage.weightKg().signum() == 0) break;
            stage = i < last.size() ? last.get(i) : new SetDrop(lighter(stage.weightKg()), stage.reps());
            planned.add(stage);
        }
        return List.copyOf(planned);
    }

    private static BigDecimal lighter(BigDecimal weightKg) {
        return weightKg == null ? null : weightKg.multiply(KEPT).divide(PLATE_KG, 0, RoundingMode.DOWN).multiply(PLATE_KG);
    }

    /** Whether each stage is lighter than the one before it, as far as the weights are known. */
    public static boolean descend(BigDecimal weightKg, List<SetDrop> drops) {
        BigDecimal before = weightKg;
        for (SetDrop drop : drops) {
            if (drop.weightKg() == null) continue;
            if (before != null && drop.weightKg().compareTo(before) >= 0) return false;
            before = drop.weightKg();
        }
        return true;
    }

    /** The previous version of the API can mark a set as done without knowing that a reduction was still to fill in. */
    BigDecimal volumeKg() {
        if (weightKg == null || reps == null) return BigDecimal.ZERO;
        return weightKg.multiply(new BigDecimal(reps));
    }
}
