package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;

import java.time.LocalDate;
import java.util.List;

/**
 * Histórico: the days (product dates, both inclusive), the media types and a piece of the title. Nulls and an empty
 * list mean “any”.
 */
public record HistoryFilter(LocalDate from, LocalDate to, List<MediaType> types, String query) {
    public HistoryFilter {
        types = types == null ? List.of() : List.copyOf(types);
        query = query == null || query.isBlank() ? null : query.strip();
        if (from != null && to != null && from.isAfter(to))
            throw new WorkDomainException("INVALID_REQUEST", "from", "A data inicial vem depois da final.");
        if (query != null && query.length() > LibraryFilter.QUERY_MAX)
            throw new WorkDomainException("INVALID_REQUEST", "q", "Use até " + LibraryFilter.QUERY_MAX + " caracteres na busca.");
    }
}
