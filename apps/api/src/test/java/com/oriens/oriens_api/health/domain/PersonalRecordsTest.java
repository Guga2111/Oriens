package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.PersonalRecords.Best;
import com.oriens.oriens_api.health.domain.PersonalRecords.Effort;
import com.oriens.oriens_api.health.domain.SetRecord.Type;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PersonalRecordsTest {
    private static final ExerciseRef BENCH = ExerciseRef.of(ExerciseSource.CATALOG, 1L);
    private static final ExerciseRef OWN_WITH_THE_SAME_ID = ExerciseRef.of(ExerciseSource.CUSTOM, 1L);
    private final List<Effort> efforts = new ArrayList<>();

    @ParameterizedTest
    @CsvSource({"80, 8, 101.3", "80, 1, 80.0", "80, 2, 85.3", "82.5, 8, 104.5", "110, 6, 132.0", "0, 12, 0.0"})
    void theEstimatedMaximumFollowsEpleyAndASingleRepetitionIsTheWeight(BigDecimal kg, int reps, BigDecimal expected) {
        assertThat(OneRepMax.of(kg, reps)).isEqualTo(expected);
    }

    @Test
    void aHeavierSetBeatsTheWeightRecordAndRepeatingItDoesNot() {
        long before = did(1, BENCH, "77.5", 10), record = did(2, BENCH, "80", 9), again = did(2, BENCH, "80", 9);
        PersonalRecords records = new PersonalRecords(efforts);
        assertThat(records.of(before)).isEqualTo(new SetRecord(Type.FIRST, new BigDecimal("77.5"), null));
        assertThat(records.of(record)).isEqualTo(new SetRecord(Type.WEIGHT, new BigDecimal("80"), new BigDecimal("77.5")));
        assertThat(records.of(again)).isNull();
    }

    @Test
    void moreRepetitionsBeatOnlyTheEstimatedMaximum() {
        did(1, BENCH, "80", 8);
        long more = did(2, BENCH, "80", 9), equal = did(2, BENCH, "80", 9), lighter = did(2, BENCH, "70", 20);
        PersonalRecords records = new PersonalRecords(efforts);
        assertThat(records.of(more)).isEqualTo(new SetRecord(Type.ESTIMATED_ONE_REP_MAX, new BigDecimal("104.0"), new BigDecimal("101.3")));
        assertThat(records.of(equal)).isNull();
        assertThat(records.of(lighter)).isEqualTo(new SetRecord(Type.ESTIMATED_ONE_REP_MAX, new BigDecimal("116.7"), new BigDecimal("104.0")));
    }

    @Test
    void aSetWithoutWeightNeitherMakesNorBeatsARecord() {
        long bodyweight = did(1, BENCH, "0", 12), first = did(1, BENCH, "5", 8);
        PersonalRecords records = new PersonalRecords(efforts);
        assertThat(records.of(bodyweight)).isNull();
        assertThat(records.of(first).type()).isEqualTo(Type.FIRST);
    }

    @Test
    void eachExerciseHasItsOwnRecordsEvenWithTheSameId() {
        did(1, BENCH, "100", 5);
        long own = did(2, OWN_WITH_THE_SAME_ID, "20", 5);
        assertThat(new PersonalRecords(efforts).of(own).type()).isEqualTo(Type.FIRST);
    }

    @Test
    void theBestBeforeASessionIgnoresTheSessionAndTheLaterOnes() {
        did(1, BENCH, "70", 12);
        did(1, BENCH, "80", 1);
        did(3, BENCH, "90", 5);
        PersonalRecords records = new PersonalRecords(efforts);
        assertThat(records.before(1L, BENCH)).isNull();
        assertThat(records.before(2L, BENCH)).isEqualTo(new Best(new BigDecimal("80"), new BigDecimal("98.0")));
        assertThat(records.before(3L, BENCH)).isEqualTo(records.before(2L, BENCH));
        assertThat(records.before(4L, BENCH).weightKg()).isEqualTo(new BigDecimal("90"));
        assertThat(records.before(4L, OWN_WITH_THE_SAME_ID)).isNull();
    }

    private long did(long session, ExerciseRef exercise, String kg, int reps) {
        efforts.add(new Effort(efforts.size() + 1L, session, exercise, new BigDecimal(kg), reps));
        return efforts.size();
    }
}
