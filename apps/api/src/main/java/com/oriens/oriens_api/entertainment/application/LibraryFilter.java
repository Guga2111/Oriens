package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.springframework.data.domain.Sort;

import java.time.LocalDate;
import java.util.List;

/**
 * Minha lista: the account's filters and ordering. Empty lists and nulls mean “any”. Dates are product dates
 * (America/Recife); the rating, start and finish filters read the latest cycle, so an entry without one only passes
 * when they are unset. {@code collectionId} keeps the entries of one of the account's collections.
 */
public record LibraryFilter(
    List<MediaType> types, List<ConsumptionStatus> statuses, boolean favorite, boolean pinned,
    Integer ratingMin, Integer ratingMax, LocalDate startedFrom, LocalDate startedTo,
    LocalDate finishedFrom, LocalDate finishedTo, LocalDate activeSince, String query, Long collectionId,
    LibrarySort sort, Sort.Direction direction
) {
    static final int QUERY_MAX = 200;

    public LibraryFilter {
        types = types == null ? List.of() : List.copyOf(types);
        statuses = statuses == null ? List.of() : List.copyOf(statuses);
        query = query == null || query.isBlank() ? null : query.strip();
        sort = sort == null ? LibrarySort.ACTIVITY : sort;
        direction = direction == null ? Sort.Direction.DESC : direction;
        if (ratingMin != null && (ratingMin < 1 || ratingMin > 10) || ratingMax != null && (ratingMax < 1 || ratingMax > 10)
            || ratingMin != null && ratingMax != null && ratingMin > ratingMax)
            throw invalid("ratingMin", "Informe uma nota entre 1 e 10, com o mínimo até o máximo.");
        if (reversed(startedFrom, startedTo)) throw invalid("startedFrom", "A data inicial vem depois da final.");
        if (reversed(finishedFrom, finishedTo)) throw invalid("finishedFrom", "A data inicial vem depois da final.");
        if (query != null && query.length() > QUERY_MAX) throw invalid("q", "Use até " + QUERY_MAX + " caracteres na busca.");
    }

    /** Pinned first, then the latest activity: the list as it opens. */
    public static LibraryFilter all() {
        return new LibraryFilter(null, null, false, false, null, null, null, null, null, null, null, null, null, null, null);
    }

    private static boolean reversed(LocalDate from, LocalDate to) {
        return from != null && to != null && from.isAfter(to);
    }

    private static WorkDomainException invalid(String field, String message) {
        return new WorkDomainException("INVALID_REQUEST", field, message);
    }
}
