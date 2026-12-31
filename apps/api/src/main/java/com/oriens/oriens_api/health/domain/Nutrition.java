package com.oriens.oriens_api.health.domain;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Stream;

/**
 * Calories and nutrients, with one decimal place. A null nutrient is one that the source does not tell: it is not zero,
 * and a sum that leaves it out says so.
 */
@Embeddable
@Schema(name = "HealthNutrition")
public record Nutrition(@Column(nullable = false) BigDecimal kcal, @Column(name = "protein_g") BigDecimal proteinG,
                        @Column(name = "carbs_g") BigDecimal carbsG, @Column(name = "fat_g") BigDecimal fatG,
                        @Column(name = "fiber_g") BigDecimal fiberG) {
    public enum Nutrient { PROTEIN, CARBS, FAT, FIBER }

    /** What {@code amount} has, when these values are those of {@code base}. */
    public Nutrition of(BigDecimal amount, BigDecimal base) {
        return map(value -> value.multiply(amount).divide(base, 1, RoundingMode.HALF_UP));
    }

    /** The sum of what is known: null only when no part tells the nutrient. */
    public static Nutrition sum(Collection<Nutrition> parts) {
        return new Nutrition(sum(parts, Nutrition::kcal), sum(parts, Nutrition::proteinG), sum(parts, Nutrition::carbsG),
            sum(parts, Nutrition::fatG), sum(parts, Nutrition::fiberG));
    }

    /** The nutrients that some part does not tell, so their sum is lower than the real one. */
    public static List<Nutrient> missing(Collection<Nutrition> parts) {
        return Stream.of(Nutrient.values()).filter(nutrient -> parts.stream().anyMatch(part -> part.value(nutrient) == null)).toList();
    }

    private BigDecimal value(Nutrient nutrient) {
        return switch (nutrient) {
            case PROTEIN -> proteinG;
            case CARBS -> carbsG;
            case FAT -> fatG;
            case FIBER -> fiberG;
        };
    }

    private Nutrition map(Function<BigDecimal, BigDecimal> change) {
        return new Nutrition(change.apply(kcal), known(proteinG, change), known(carbsG, change), known(fatG, change), known(fiberG, change));
    }

    private static BigDecimal known(BigDecimal value, Function<BigDecimal, BigDecimal> change) {
        return value == null ? null : change.apply(value);
    }

    private static BigDecimal sum(Collection<Nutrition> parts, Function<Nutrition, BigDecimal> value) {
        return parts.stream().map(value).filter(Objects::nonNull).reduce(BigDecimal::add).orElse(null);
    }
}
