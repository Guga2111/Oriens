package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;

import java.math.BigDecimal;
import java.util.List;

/**
 * Escolher o que consumir: the filters of the draw. Empty lists and nulls mean “any”, except the statuses, which default
 * to planned and in progress. {@code maxMinutes} set turns the duration filter on, and then only movies, series and anime
 * with a known duration pass. The platforms narrow the games only; the other types pass them. {@code collectionId} keeps
 * the entries of one of the account's collections and combines with every other filter.
 */
public record PickFilter(
    List<MediaType> types, List<ConsumptionStatus> statuses, List<String> genres, Integer maxMinutes,
    BigDecimal minRating, Integer yearFrom, Integer yearTo, List<String> platforms, Long collectionId
) {
    static final List<ConsumptionStatus> DEFAULT_STATUSES = List.of(ConsumptionStatus.PLANNED, ConsumptionStatus.IN_PROGRESS);
    static final int LIST_MAX = 50;
    static final int VALUE_MAX = 100;

    public PickFilter {
        types = types == null ? List.of() : List.copyOf(types);
        statuses = statuses == null || statuses.isEmpty() ? DEFAULT_STATUSES : List.copyOf(statuses);
        genres = values("genre", genres);
        platforms = values("platform", platforms);
        if (maxMinutes != null && (maxMinutes < 1 || maxMinutes > 1440))
            throw invalid("maxMinutes", "Informe uma duração entre 1 e 1440 minutos.");
        if (minRating != null && (minRating.signum() < 0 || minRating.compareTo(BigDecimal.TEN) > 0))
            throw invalid("minRating", "Informe uma nota externa entre 0 e 10.");
        if (yearFrom != null && yearTo != null && yearFrom > yearTo)
            throw invalid("yearFrom", "O ano inicial vem depois do final.");
    }

    PickFilter withTypes(List<MediaType> only) {
        return new PickFilter(only, statuses, genres, maxMinutes, minRating, yearFrom, yearTo, platforms, collectionId);
    }

    PickFilter withStatuses(List<ConsumptionStatus> only) {
        return new PickFilter(types, only, genres, maxMinutes, minRating, yearFrom, yearTo, platforms, collectionId);
    }

    PickFilter withGenres(List<String> only) {
        return new PickFilter(types, statuses, only, maxMinutes, minRating, yearFrom, yearTo, platforms, collectionId);
    }

    PickFilter withPlatforms(List<String> only) {
        return new PickFilter(types, statuses, genres, maxMinutes, minRating, yearFrom, yearTo, only, collectionId);
    }

    private static List<String> values(String field, List<String> given) {
        if (given == null) return List.of();
        List<String> kept = given.stream().filter(v -> v != null && !v.isBlank()).map(String::strip).distinct().toList();
        if (kept.size() > LIST_MAX || kept.stream().anyMatch(v -> v.length() > VALUE_MAX))
            throw invalid(field, "Use até " + LIST_MAX + " valores de até " + VALUE_MAX + " caracteres.");
        return kept;
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }
}
