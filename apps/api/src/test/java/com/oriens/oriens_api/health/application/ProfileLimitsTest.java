package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.health.domain.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.LocalDate;

import static com.oriens.oriens_api.health.domain.WeightGoal.*;
import static org.assertj.core.api.Assertions.*;

/** Each limit on both of its sides, for a person of 178 cm whose BMI 18,5 is 58,6154 kg. */
class ProfileLimitsTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    @ParameterizedTest
    @CsvSource({"2008-12-25,true", "2008-12-26,false", "1926-12-25,true", "1925-12-26,true", "1925-12-25,false", "2027-01-01,false"})
    void theAgeGoesFromEighteenToAHundred(LocalDate birthDate, boolean accepted) {
        verify(new PhysicalProfile(Sex.MALE, birthDate, 178, ActivityLevel.LIGHT, MAINTAIN, null, null, null), "80",
            accepted ? null : "AGE_OUT_OF_RANGE", "birthDate");
    }

    @ParameterizedTest
    @CsvSource({"80,0.8,true", "80,0.81,false", "50.5,0.5,true", "49.9,0.5,false"})
    void thePaceGoesUpToOnePercentOfTheWeight(String weight, String pace, boolean accepted) {
        // Gaining, so that a light person still has a target above the lowest one.
        verify(profile(GAIN, "85", pace, null, Sex.MALE), weight, accepted ? null : "PACE_TOO_FAST", "weeklyPaceKg");
    }

    @ParameterizedTest
    @CsvSource({"LOSE,80,58.62,true", "LOSE,80,58.61,false", "GAIN,50,58.62,true", "GAIN,50,58.61,false"})
    void theTargetStartsAtBmiEighteenAndAHalf(WeightGoal goal, String weight, String target, boolean accepted) {
        verify(profile(goal, target, "0.25", null, Sex.MALE), weight, accepted ? null : "TARGET_TOO_LOW", "targetWeightKg");
    }

    @ParameterizedTest
    @CsvSource({"LOSE,79.99,true", "LOSE,80,false", "LOSE,85,false", "GAIN,80.01,true", "GAIN,80,false", "GAIN,75,false"})
    void theTargetIsOnTheSideOfTheGoal(WeightGoal goal, String target, boolean accepted) {
        verify(profile(goal, target, "0.25", null, Sex.MALE), "80", accepted ? null : "TARGET_AGAINST_GOAL", "targetWeightKg");
    }

    @ParameterizedTest
    @CsvSource({"FEMALE,1200,true", "FEMALE,1199,false", "MALE,1500,true", "MALE,1499,false", "MALE,6000,true", "MALE,6001,false", "FEMALE,-1,false"})
    void theManualCaloriesHaveALowestAndAHighestValue(Sex sex, int kcal, boolean accepted) {
        verify(profile(LOSE, "75", "0.25", kcal, sex), "80", accepted ? null : "KCAL_OUT_OF_RANGE", "manualKcal");
    }

    @Test
    void theTargetAndThePaceComeWithLosingAndGainingOnly() {
        verify(profile(LOSE, null, "0.25", null, Sex.MALE), "80", "INVALID_REQUEST", "targetWeightKg");
        verify(profile(GAIN, "85", null, null, Sex.MALE), "80", "INVALID_REQUEST", "weeklyPaceKg");
        verify(profile(MAINTAIN, "80", null, null, Sex.MALE), "80", "INVALID_REQUEST", "targetWeightKg");
        verify(profile(MAINTAIN, null, "0.25", null, Sex.MALE), "80", "INVALID_REQUEST", "weeklyPaceKg");
        verify(profile(MAINTAIN, null, null, null, Sex.MALE), "80", null, null);
    }

    @Test
    void theMessagesSayTheLimit() {
        assertThatThrownBy(() -> ProfileLimits.check(profile(LOSE, "50", "0.25", null, Sex.MALE), new BigDecimal("80"), TODAY))
            .hasMessage("Para a sua altura, a meta mínima é 58,7 kg.");
        assertThatThrownBy(() -> ProfileLimits.check(profile(LOSE, "70", "1", null, Sex.MALE), new BigDecimal("80.55"), TODAY))
            .hasMessage("Use um ritmo de até 0,8 kg por semana.");
        assertThatThrownBy(() -> ProfileLimits.check(profile(LOSE, "70", "0.25", 900, Sex.FEMALE), new BigDecimal("80"), TODAY))
            .hasMessage("Use entre 1.200 e 6.000 kcal.");
    }

    private static PhysicalProfile profile(WeightGoal goal, String target, String pace, Integer kcal, Sex sex) {
        return new PhysicalProfile(sex, LocalDate.of(1996, 6, 15), 178, ActivityLevel.LIGHT, goal,
            target == null ? null : new BigDecimal(target), pace == null ? null : new BigDecimal(pace), kcal);
    }

    private static void verify(PhysicalProfile profile, String weight, String code, String field) {
        if (code == null) {
            assertThatCode(() -> ProfileLimits.check(profile, new BigDecimal(weight), TODAY)).doesNotThrowAnyException();
            return;
        }
        assertThatThrownBy(() -> ProfileLimits.check(profile, new BigDecimal(weight), TODAY))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> {
                assertThat(e.getCode()).isEqualTo(code);
                assertThat(e.getField()).isEqualTo(field);
            });
    }
}
