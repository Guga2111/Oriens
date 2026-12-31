package com.oriens.oriens_api.health.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** The text that finds an exercise, compared without case or accents: "triceps" finds "Tríceps". */
public final class ExerciseSearchText {
    private ExerciseSearchText() {}

    /** One line each: the name first, then the other names, the main muscle and the equipment. */
    public static String of(String name, List<String> otherNames, MuscleGroup muscle, Equipment equipment) {
        return Stream.of(Stream.of(name), otherNames.stream(), Stream.of(muscle.getLabel(), equipment.getLabel()))
            .flatMap(lines -> lines).map(ExerciseSearchText::normalize).collect(Collectors.joining("\n"));
    }

    /** The words of a search; an exercise must have all of them. */
    public static List<String> terms(String query) {
        return query == null ? List.of() : Stream.of(normalize(query).split(" ")).filter(term -> !term.isEmpty()).distinct().toList();
    }

    private static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
            .replaceAll("[\\s\\p{Z}\\p{Cntrl}]+", " ").strip();
    }
}
