package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.application.CatalogResolver;
import com.oriens.oriens_api.entertainment.application.CatalogSearch;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult;
import com.oriens.oriens_api.entertainment.application.LibraryViews;
import com.oriens.oriens_api.entertainment.application.MediaItemView;
import com.oriens.oriens_api.entertainment.application.ReleaseCalendar;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.security.WorkOwner;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.Set;

/**
 * Shared catalog: any signed-in account may search and resolve; the catalog has no owner. Search results carry only
 * the signed-in account's own library entries.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment")
public class EntertainmentCatalogController {
    private final CatalogSearch search;
    private final CatalogResolver resolver;
    private final LibraryViews library;
    private final ReleaseCalendar releases;
    private final WorkOwner owner;

    @GetMapping("/search")
    public CatalogSearchResult search(Authentication auth, @RequestParam String q,
                                      @RequestParam(required = false) Set<MediaType> types) {
        Long user = owner.id(auth);
        CatalogSearchResult found = search.search(q, types);
        return found.withEntries(library.byRefs(user, found.refs()));
    }

    @GetMapping("/releases")
    public ReleaseCalendar.Calendar releases(Authentication auth,
                                              @RequestParam @Parameter(example = "2026-03") String month,
                                              @RequestParam(defaultValue = "POPULAR") ReleaseCalendar.View view,
                                              @RequestParam(required = false) Set<MediaType> types) {
        return releases.calendar(owner.id(auth), releaseMonth(month), view, types);
    }

    private static YearMonth releaseMonth(String value) {
        if (value.matches("[0-9]{4}-[0-9]{2}") && !value.startsWith("0000")) {
            try {
                return YearMonth.parse(value);
            } catch (DateTimeParseException ignored) {
                // Invalid month uses the same field error as invalid format.
            }
        }
        throw new WorkDomainException("INVALID_REQUEST", "month", "Informe o mês no formato AAAA-MM.");
    }

    @PostMapping("/items/resolve")
    public MediaItemView resolve(Authentication auth, @Valid @RequestBody ResolveMediaItem command) {
        owner.id(auth);
        return resolver.resolve(command.type(), new ExternalRef(command.provider(), command.externalId()));
    }
}
