package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.PhysicalProfile;
import com.oriens.oriens_api.health.domain.WeightGoal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Locale;

/** What a profile must respect for the plan to be safe (spec "Primeiros passos"), given the weight it starts from. */
final class ProfileLimits {
    static final int MIN_AGE = 18;
    static final int MAX_AGE = 100;
    static final int MAX_KCAL = 6000;
    private static final String MIN_TARGET_BMI = "18.5";
    private static final BigDecimal MAX_WEEKLY_SHARE = new BigDecimal("0.01");

    private ProfileLimits() {}

    static void check(PhysicalProfile profile, BigDecimal weightKg, LocalDate today) {
        checkAge(profile.ageOn(today));
        if (profile.goal() == WeightGoal.MAINTAIN) checkNoTarget(profile);
        else checkTarget(profile, weightKg);
        checkManualKcal(profile);
    }

    private static void checkAge(int age) {
        if (age < MIN_AGE) throw rule("AGE_OUT_OF_RANGE", "birthDate", "O cálculo vale a partir de " + MIN_AGE + " anos.");
        if (age > MAX_AGE) throw rule("AGE_OUT_OF_RANGE", "birthDate", "Confira o ano de nascimento.");
    }

    private static void checkNoTarget(PhysicalProfile profile) {
        if (profile.targetWeightKg() != null) throw invalid("targetWeightKg", "Para manter o peso, não informe um peso desejado.");
        if (profile.weeklyPaceKg() != null) throw invalid("weeklyPaceKg", "Para manter o peso, não informe um ritmo.");
    }

    private static void checkTarget(PhysicalProfile profile, BigDecimal weightKg) {
        BigDecimal target = profile.targetWeightKg();
        BigDecimal pace = profile.weeklyPaceKg();
        if (target == null) throw invalid("targetWeightKg", "Informe o peso que quer alcançar.");
        if (pace == null) throw invalid("weeklyPaceKg", "Escolha o ritmo por semana.");

        boolean losing = profile.goal() == WeightGoal.LOSE;
        if (losing && target.compareTo(weightKg) >= 0)
            throw rule("TARGET_AGAINST_GOAL", "targetWeightKg", "Para perder, use menos que " + kg(weightKg) + " kg.");
        if (!losing && target.compareTo(weightKg) <= 0)
            throw rule("TARGET_AGAINST_GOAL", "targetWeightKg", "Para ganhar, use mais que " + kg(weightKg) + " kg.");

        BigDecimal lowest = profile.weightAtBmi(MIN_TARGET_BMI);
        if (target.compareTo(lowest) < 0)
            throw rule("TARGET_TOO_LOW", "targetWeightKg", "Para a sua altura, a meta mínima é " + kg(lowest.setScale(1, RoundingMode.CEILING)) + " kg.");

        BigDecimal fastest = weightKg.multiply(MAX_WEEKLY_SHARE);
        if (pace.compareTo(fastest) > 0)
            throw rule("PACE_TOO_FAST", "weeklyPaceKg", "Use um ritmo de até " + kg(fastest.setScale(2, RoundingMode.FLOOR)) + " kg por semana.");
    }

    private static void checkManualKcal(PhysicalProfile profile) {
        Integer kcal = profile.manualKcal();
        int lowest = profile.sex().getMinimumKcal();
        if (kcal != null && (kcal < lowest || kcal > MAX_KCAL))
            throw rule("KCAL_OUT_OF_RANGE", "manualKcal", String.format(Locale.of("pt", "BR"), "Use entre %,d e %,d kcal.", lowest, MAX_KCAL));
    }

    private static String kg(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString().replace('.', ',');
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }

    private static WorkDomainException rule(String code, String field, String message) {
        return new WorkDomainException(code, field, message);
    }
}
