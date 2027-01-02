package com.oriens.oriens_api.health.domain;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Two or more neighbours of a workout done in turns. Each exercise has the number of its superset, or null, and these
 * methods read the numbers in the order of the workout.
 */
public final class Superset {
    public static final String RULE = "Um superset junta 2 ou mais exercícios vizinhos.";

    private Superset() {}

    /** Whether every number belongs to a single run of two or more neighbours. */
    public static boolean areValid(List<Integer> numbers) {
        Set<Integer> seen = new HashSet<>();
        for (int from = 0, to; from < numbers.size(); from = to) {
            to = endOfRun(numbers, from);
            if (numbers.get(from) != null && (to - from < 2 || !seen.add(numbers.get(from)))) return false;
        }
        return true;
    }

    /** The supersets numbered from 1 in their order. One left with a single exercise is no longer one. */
    public static List<Integer> renumbered(List<Integer> numbers) {
        List<Integer> result = new ArrayList<>();
        int next = 1;
        for (int from = 0, to; from < numbers.size(); from = to) {
            to = endOfRun(numbers, from);
            Integer number = numbers.get(from) == null || to - from < 2 ? null : Integer.valueOf(next++);
            for (int i = from; i < to; i++) result.add(number);
        }
        return result;
    }

    private static int endOfRun(List<Integer> numbers, int from) {
        int to = from + 1;
        while (to < numbers.size() && Objects.equals(numbers.get(to), numbers.get(from))) to++;
        return to;
    }
}
