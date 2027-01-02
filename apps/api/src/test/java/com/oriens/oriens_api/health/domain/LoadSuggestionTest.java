package com.oriens.oriens_api.health.domain;

import com.oriens.oriens_api.health.domain.LoadSuggestion.Done;
import com.oriens.oriens_api.health.domain.LoadSuggestion.Outcome;
import com.oriens.oriens_api.health.domain.LoadSuggestion.Reason.Code;
import com.oriens.oriens_api.health.domain.Progression.Rule;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/** The examples of docs/plans/2026-12-25-health-slice2-rules.md, with a step of 2.5 kg and a minimum RIR of 1. */
class LoadSuggestionTest {
    /** A set is "kg x reps", with "@rir" when it was written, "F" for failure and "W" for a warm-up. */
    @ParameterizedTest(name = "{0} {1} after {2}")
    @CsvSource(delimiter = '|', value = {
        "DOUBLE | 3 8 10 | 60x10 60x10 60x10       | PROGRESS   | 62.5x8 62.5x8 62.5x8 | TARGET_REACHED |",
        "DOUBLE | 3 8 10 | 60x10 60x9 60x8         | HOLD       | 60x10 60x10 60x9     | BELOW_TARGET   | 2 3",
        "DOUBLE | 3 8 10 | 60x10@2 60x10@1 60x10@0 | HOLD       | 60x10 60x10 60x10    | LOW_RIR        | 3",
        "DOUBLE | 3 8 10 | 60x10 60x10             | HOLD       | 60x10 60x10 60x10    | MISSING_SETS   |",
        "DOUBLE | 3 8 10 | 60x10 70x10 80x10       | PROGRESS   | 62.5x8 72.5x8 82.5x8 | TARGET_REACHED |",
        "LINEAR | 3 8 8  | 70x8 70x8 70x8          | PROGRESS   | 72.5x8 72.5x8 72.5x8 | TARGET_REACHED |",
        "LINEAR | 3 8 8  | 70x8 70x8 70x7          | HOLD       | 70x8 70x8 70x8       | BELOW_TARGET   | 3",
        "DOUBLE | 3 8 12 | 0x12 0x10 0x9           | HOLD       | 0x12 0x11 0x10       | BELOW_TARGET   | 2 3",
        "DOUBLE | 3 8 10 |                         | NO_HISTORY |                      | NO_HISTORY     |",
        "LINEAR | 3 8 8  |                         | NO_HISTORY |                      | NO_HISTORY     |",
        // The linear rule asks for the bottom of the range, and keeps what went over it.
        "LINEAR | 2 8 12 | 70x9 70x8               | PROGRESS   | 72.5x8 72.5x8        | TARGET_REACHED |",
        "LINEAR | 2 8 12 | 70x11 70x6              | HOLD       | 70x11 70x8           | BELOW_TARGET   | 2",
        // Failure is RIR 0, whatever was written; a RIR at the minimum is enough.
        "DOUBLE | 2 8 10 | 60x10 60x10F@3          | HOLD       | 60x10 60x10          | LOW_RIR        | 2",
        "DOUBLE | 2 8 10 | 60x10@1 60x10           | PROGRESS   | 62.5x8 62.5x8        | TARGET_REACHED |",
        // Warm-ups and the sets beyond the plan are out of it.
        "DOUBLE | 2 8 10 | 30x5W 60x10 60x10 60x4@0 | PROGRESS  | 62.5x8 62.5x8        | TARGET_REACHED |",
        "DOUBLE | 2 8 10 | 60x10W 60x10W           | NO_HISTORY |                      | NO_HISTORY     |",
        // Without weight, both rules go to the top and then repeat it, and the RIR has nothing to hold.
        "LINEAR | 2 8 12 | 0x8 0x8                 | HOLD       | 0x9 0x9              | BELOW_TARGET   | 1 2",
        "LINEAR | 2 8 12 | 0x12@0 0x13             | HOLD       | 0x12 0x13            | NO_LOAD        |",
        "DOUBLE | 2 8 10 | 0x10 20x10              | PROGRESS   | 0x10 22.5x8          | TARGET_REACHED |",
        "DOUBLE | 1 8 10 | 998x10                  | PROGRESS   | 999x8                | TARGET_REACHED |",
    })
    void followsTheExamples(Rule rule, String plan, String last, Outcome outcome, String sets, Code code, String numbers) {
        LoadSuggestion suggestion = suggest(Progression.of(rule, null, null), plan, last);
        assertThat(suggestion.outcome()).isEqualTo(outcome);
        assertThat(text(suggestion)).isEqualTo(sets == null ? "" : sets);
        assertThat(suggestion.reason().code()).isEqualTo(code);
        assertThat(suggestion.reason().setNumbers().stream().map(String::valueOf).collect(Collectors.joining(" "))).isEqualTo(numbers == null ? "" : numbers);
    }

    @Test
    void withoutAMinimumTheRirNeverHoldsTheLoad() {
        assertThat(text(suggest(Progression.of(Rule.DOUBLE, new BigDecimal("1.25"), 0), "2 8 10", "60x10@0 60x10F"))).isEqualTo("61.25x8 61.25x8");
    }

    @Test
    void theReasonHasTheNumbersToExplainIt() {
        LoadSuggestion.Reason reason = suggest(Progression.of(Rule.DOUBLE, null, 2), "4 8 10", "60x10 60x10").reason();
        assertThat(reason).isEqualTo(new LoadSuggestion.Reason(Code.MISSING_SETS, 4, 2, 10, 2, List.of()));
    }

    private static LoadSuggestion suggest(Progression progression, String plan, String last) {
        int[] range = Arrays.stream(plan.split(" ")).mapToInt(Integer::parseInt).toArray();
        List<Done> done = last == null ? List.of() : Arrays.stream(last.split(" ")).map(LoadSuggestionTest::set).toList();
        return LoadSuggestion.of(progression, range[0], range[1], range[2], done);
    }

    private static Done set(String text) {
        String[] rir = text.split("@"), values = rir[0].replaceAll("[FW]", "").split("x");
        SetType type = rir[0].endsWith("F") ? SetType.FAILURE : rir[0].endsWith("W") ? SetType.WARMUP : SetType.WORKING;
        return new Done(type, new BigDecimal(values[0]), Integer.parseInt(values[1]), rir.length == 1 ? null : Integer.valueOf(rir[1]));
    }

    private static String text(LoadSuggestion suggestion) {
        return suggestion.sets().stream().map(set -> set.weightKg().stripTrailingZeros().toPlainString() + "x" + set.reps()).collect(Collectors.joining(" "));
    }
}
