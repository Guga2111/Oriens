package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/**
 * The daily goals of a profile, from the weight and the day of its last edit (spec "Primeiros passos").
 * {@code suggestedKcal} is the calculation and {@code kcal} is what counts: the manual calories when there are any.
 * {@code minimumApplied} says that the lowest daily calories replaced the calculated ones, so the pace will be slower.
 * {@code expectedWeeklyChangeKg}, negative when losing, follows {@code kcal}; {@code weeksToTarget} is null when it does
 * not lead to the target.
 */
@Schema(name = "HealthPlan")
public record HealthPlan(BigDecimal weightKg, LocalDate calculatedOn, int expenditureKcal, int suggestedKcal,
                         boolean minimumApplied, int kcal, int proteinG, int carbsG, int fatG, int fiberG, int waterMl,
                         BigDecimal expectedWeeklyChangeKg, Integer weeksToTarget) {
    private static final BigDecimal KCAL_PER_KG = new BigDecimal(7700);
    private static final BigDecimal WEEK = new BigDecimal(7);
    /** Of protein and of carbohydrate. */
    private static final BigDecimal KCAL_PER_G = new BigDecimal(4);
    private static final BigDecimal FAT_KCAL_PER_G = new BigDecimal(9);

    public static HealthPlan of(PhysicalProfile profile, BigDecimal weightKg, LocalDate on) {
        int expenditure = nearest(restingKcal(profile, weightKg, on).multiply(profile.activityLevel().getFactor()), 10);
        int wanted = nearest(BigDecimal.valueOf(expenditure).add(dailyAdjustment(profile)), 10);
        int suggested = Math.max(profile.sex().getMinimumKcal(), wanted);
        int kcal = profile.manualKcal() == null ? suggested : profile.manualKcal();

        // Above BMI 25, protein and fat follow the weight at BMI 25 instead of the whole weight.
        BigDecimal reference = weightKg.min(profile.weightAtBmi("25"));
        int protein = nearest(reference.multiply(new BigDecimal(2)), 1);
        int fat = nearest(reference.multiply(new BigDecimal("0.8")), 1);
        BigDecimal energy = new BigDecimal(kcal);
        BigDecimal left = energy.subtract(KCAL_PER_G.multiply(new BigDecimal(protein))).subtract(FAT_KCAL_PER_G.multiply(new BigDecimal(fat)));
        int carbs = Math.max(0, nearest(left.divide(KCAL_PER_G), 1));
        int fiber = nearest(energy.multiply(new BigDecimal(14)).movePointLeft(3), 1);
        int water = nearest(weightKg.multiply(new BigDecimal(35)), 500);

        BigDecimal balance = energy.subtract(new BigDecimal(expenditure));
        return new HealthPlan(weightKg, on, expenditure, suggested, suggested > wanted, kcal, protein, carbs, fat, fiber, water,
            balance.multiply(WEEK).divide(KCAL_PER_KG, 2, RoundingMode.HALF_UP), weeksToTarget(profile, weightKg, balance));
    }

    /** Mifflin-St Jeor. */
    private static BigDecimal restingKcal(PhysicalProfile profile, BigDecimal weightKg, LocalDate on) {
        return weightKg.multiply(BigDecimal.TEN)
            .add(new BigDecimal("6.25").multiply(new BigDecimal(profile.heightCm())))
            .add(new BigDecimal(profile.sex().getFormulaOffset() - 5 * profile.ageOn(on)));
    }

    private static BigDecimal dailyAdjustment(PhysicalProfile profile) {
        if (profile.goal() == WeightGoal.MAINTAIN) return BigDecimal.ZERO;
        // 7,700 / 7 is exactly 1,100 kcal a day for each kilogram a week.
        BigDecimal daily = profile.weeklyPaceKg().multiply(KCAL_PER_KG.divide(WEEK));
        return profile.goal() == WeightGoal.LOSE ? daily.negate() : daily;
    }

    private static Integer weeksToTarget(PhysicalProfile profile, BigDecimal weightKg, BigDecimal balance) {
        if (profile.goal() == WeightGoal.MAINTAIN) return null;
        BigDecimal missing = profile.targetWeightKg().subtract(weightKg);
        if (missing.signum() * balance.signum() <= 0) return null;
        return missing.multiply(KCAL_PER_KG).divide(balance.multiply(WEEK), 0, RoundingMode.CEILING).intValueExact();
    }

    private static int nearest(BigDecimal value, int step) {
        return value.divide(new BigDecimal(step), 0, RoundingMode.HALF_UP).intValueExact() * step;
    }
}
