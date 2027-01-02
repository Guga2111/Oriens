package com.oriens.oriens_api.health.domain;

import java.util.List;
import java.util.stream.Stream;

/** The text that finds an exercise. */
public final class ExerciseSearchText {
    private ExerciseSearchText() {}

    /** One line each: the name first, then the other names, the main muscle and the equipment. */
    public static String of(String name, List<String> otherNames, MuscleGroup muscle, Equipment equipment) {
        return SearchText.lines(Stream.of(Stream.of(name), otherNames.stream(), Stream.of(muscle.getLabel(), equipment.getLabel())).flatMap(lines -> lines));
    }

    /** The words of a search; an exercise must have all of them. */
    public static List<String> terms(String query) {
        return SearchText.terms(query);
    }
}
