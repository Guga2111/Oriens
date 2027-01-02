package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.LocalDate;

import static com.oriens.oriens_api.health.domain.ActivityLevel.*;
import static com.oriens.oriens_api.health.domain.Sex.*;
import static com.oriens.oriens_api.health.domain.WeightGoal.*;
import static org.assertj.core.api.Assertions.assertThat;

class HealthPlanTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    @Test
    void matchesTheExampleOfTheSpec() {
        HealthPlan plan = plan(profile(MALE, "1996-06-15", 178, MODERATE, LOSE, "84", "0.25", null), "90.5");

        assertThat(plan.expenditureKcal()).isEqualTo(2900);
        assertThat(plan.kcal()).isEqualTo(2630);
        assertThat(plan.suggestedKcal()).isEqualTo(2630);
        assertThat(plan.minimumApplied()).isFalse();
        assertThat(plan.proteinG()).isEqualTo(158);
        assertThat(plan.carbsG()).isEqualTo(358);
        assertThat(plan.fatG()).isEqualTo(63);
        assertThat(plan.fiberG()).as("14 g for each 1,000 kcal").isEqualTo(37);
        assertThat(plan.waterMl()).isEqualTo(3000);
        assertThat(plan.weeksToTarget()).isEqualTo(27);
        assertThat(plan.expectedWeeklyChangeKg()).isEqualByComparingTo("-0.25");
        assertThat(plan.weightKg()).isEqualByComparingTo("90.5");
        assertThat(plan.calculatedOn()).isEqualTo(TODAY);
    }

    @ParameterizedTest
    @CsvSource({"1996-12-25,30", "1996-12-24,30", "1996-12-26,29", "1996-01-01,30", "2008-02-29,18"})
    void theAgeCountsOnlyCompleteYears(LocalDate birthDate, int age) {
        assertThat(profile(MALE, birthDate.toString(), 178, MODERATE, MAINTAIN, null, null, null).ageOn(TODAY)).isEqualTo(age);
    }

    /** 5 kcal of resting energy for each year: 1.872,5 against 1.877,5, times 1,55. */
    @Test
    void theBirthdayChangesTheExpenditureOnlyWhenItComes() {
        PhysicalProfile profile = profile(MALE, "1996-12-26", 178, MODERATE, MAINTAIN, null, null, null);
        assertThat(HealthPlan.of(profile, new BigDecimal("90.5"), TODAY).expenditureKcal()).isEqualTo(2910);
        assertThat(HealthPlan.of(profile, new BigDecimal("90.5"), TODAY.plusDays(1)).expenditureKcal()).isEqualTo(2900);
    }

    /** Woman, 40 years, 160 cm, 60 kg: 600 + 1.000 - 200 - 161 = 1.239 kcal at rest. */
    @ParameterizedTest
    @CsvSource({"SEDENTARY,1490", "LIGHT,1700", "MODERATE,1920", "HIGH,2140"})
    void eachActivityLevelHasItsFactor(ActivityLevel level, int expenditure) {
        HealthPlan plan = plan(profile(FEMALE, "1986-06-15", 160, level, MAINTAIN, null, null, null), "60");
        assertThat(plan.expenditureKcal()).isEqualTo(expenditure);
        assertThat(plan.kcal()).as("maintaining eats the expenditure").isEqualTo(expenditure);
        assertThat(plan.expectedWeeklyChangeKg()).isEqualByComparingTo("0");
        assertThat(plan.weeksToTarget()).isNull();
    }

    @ParameterizedTest
    @CsvSource({"FEMALE,1200", "MALE,1500"})
    void theLowestCaloriesPrevailAndThePlanSaysSo(Sex sex, int minimum) {
        HealthPlan plan = plan(profile(sex, "1966-06-15", 160, SEDENTARY, LOSE, "50", "0.55", null), "55");
        assertThat(plan.suggestedKcal()).isEqualTo(minimum);
        assertThat(plan.kcal()).isEqualTo(minimum);
        assertThat(plan.minimumApplied()).isTrue();
        assertThat(plan.expectedWeeklyChangeKg()).as("slower than chosen").isGreaterThan(new BigDecimal("-0.55"));
    }

    @Test
    void gainingAddsThePaceToTheExpenditure() {
        HealthPlan plan = plan(profile(MALE, "1996-06-15", 178, MODERATE, GAIN, "80", "0.5", null), "70");
        assertThat(plan.kcal()).isEqualTo(plan.expenditureKcal() + 550);
        assertThat(plan.expectedWeeklyChangeKg()).isEqualByComparingTo("0.5");
        assertThat(plan.weeksToTarget()).isEqualTo(20);
    }

    @Test
    void manualCaloriesReplaceTheCalculatedOnesAndKeepTheSuggestion() {
        HealthPlan plan = plan(profile(MALE, "1996-06-15", 178, MODERATE, LOSE, "84", "0.25", 2000), "90.5");
        assertThat(plan.kcal()).isEqualTo(2000);
        assertThat(plan.suggestedKcal()).isEqualTo(2630);
        assertThat(plan.proteinG()).as("protein and fat follow the weight").isEqualTo(158);
        assertThat(plan.carbsG()).as("what is left").isEqualTo(200);
        assertThat(plan.fiberG()).isEqualTo(28);
        assertThat(plan.weeksToTarget()).isEqualTo(8);

        HealthPlan above = plan(profile(MALE, "1996-06-15", 178, MODERATE, LOSE, "84", "0.25", 3500), "90.5");
        assertThat(above.weeksToTarget()).as("these calories do not lead to the target").isNull();
        assertThat(above.expectedWeeklyChangeKg()).isPositive();
    }

    @Test
    void carbohydratesNeverGoBelowZero() {
        assertThat(plan(profile(MALE, "1996-06-15", 230, SEDENTARY, LOSE, "120", "0.5", 1500), "200").carbsG()).isZero();
    }

    private static HealthPlan plan(PhysicalProfile profile, String weightKg) {
        return HealthPlan.of(profile, new BigDecimal(weightKg), TODAY);
    }

    private static PhysicalProfile profile(Sex sex, String birthDate, int heightCm, ActivityLevel level, WeightGoal goal,
                                           String target, String pace, Integer manualKcal) {
        return new PhysicalProfile(sex, LocalDate.parse(birthDate), heightCm, level, goal,
            target == null ? null : new BigDecimal(target), pace == null ? null : new BigDecimal(pace), manualKcal);
    }
}
