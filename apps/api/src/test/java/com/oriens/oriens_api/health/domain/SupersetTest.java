package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SupersetTest {
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "- - -     | true  | - - -",
        "7 7 - 3 3 | true  | 1 1 - 2 2",
        "2 2 2 1 1 | true  | 1 1 1 2 2",
        "- 1 -     | false | - - -",
        "1 - 1     | false | - - -",
        "1 1 - 1 1 | false | 1 1 - 2 2",
        "1 1 2     | false | 1 1 -",
    })
    void onlyNeighboursMakeOne(String numbers, boolean valid, String renumbered) {
        assertThat(Superset.areValid(read(numbers))).isEqualTo(valid);
        assertThat(Superset.renumbered(read(numbers))).isEqualTo(read(renumbered));
        assertThat(Superset.areValid(Superset.renumbered(read(numbers)))).isTrue();
    }

    private static List<Integer> read(String numbers) {
        return Arrays.stream(numbers.split(" ")).map(number -> number.equals("-") ? null : Integer.valueOf(number)).toList();
    }
}
