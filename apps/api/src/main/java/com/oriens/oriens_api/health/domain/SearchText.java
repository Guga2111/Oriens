package com.oriens.oriens_api.health.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Text compared without case or accents: "triceps" finds "Tríceps". */
public final class SearchText {
    private SearchText() {}

    /** One line each, in the order given. */
    public static String lines(Stream<String> texts) {
        return texts.map(SearchText::normalize).collect(Collectors.joining("\n"));
    }

    /** The words of a search; what it finds must have all of them. */
    public static List<String> terms(String query) {
        return query == null ? List.of() : Stream.of(normalize(query).split(" ")).filter(term -> !term.isEmpty()).distinct().toList();
    }

    static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
            .replaceAll("[\\s\\p{Z}\\p{Cntrl}]+", " ").strip();
    }
}
