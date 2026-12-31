package com.oriens.oriens_api.health.domain;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

/** The text that finds a food or a saved meal, and the words that a person types to find one. */
public final class FoodSearchText {
    /** The TACO writes "Frango, peito, sem pele, grelhado", without the words that join the others. */
    private static final Set<String> JOINING = Set.of("a", "o", "e", "de", "da", "do", "das", "dos", "ao", "na", "no");

    private FoodSearchText() {}

    /** One line each, the name first. Null lines are left out. */
    public static String of(String... lines) {
        return SearchText.lines(Stream.of(lines).filter(Objects::nonNull));
    }

    /** Without punctuation, joining words or the final "s" of a plural: "ovos de codorna" finds "Ovo, de codorna". */
    public static List<String> terms(String query) {
        List<String> words = SearchText.terms(query == null ? null : query.replaceAll("[,;()\"]", " "));
        List<String> telling = words.stream().filter(word -> !JOINING.contains(word)).map(FoodSearchText::singular).distinct().toList();
        return telling.isEmpty() ? words : telling;
    }

    private static String singular(String word) {
        return word.length() > 3 && word.endsWith("s") ? word.substring(0, word.length() - 1) : word;
    }
}
