package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.application.CatalogDiscovery;
import com.oriens.oriens_api.entertainment.application.CatalogResolver;
import com.oriens.oriens_api.entertainment.application.CatalogSearch;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.AgeRating;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Decade;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Platform;
import com.oriens.oriens_api.entertainment.application.LibraryViews;
import com.oriens.oriens_api.entertainment.application.MediaItemView;
import com.oriens.oriens_api.entertainment.application.ReleaseCalendar;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaGenre;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.security.WorkOwner;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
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
    private final CatalogDiscovery discovery;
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

    /** Every type with the filters and orders its source discovers by, or why it cannot discover now. */
    @GetMapping("/discover/sources")
    public List<CatalogDiscovery.Source> discoverSources(Authentication auth) {
        owner.id(auth);
        return discovery.sources();
    }

    /**
     * One page of discovery for one type. Repeat {@code genre}, {@code ageRating} and {@code platform} to accept
     * several (any of them). A filter the type's source does not take, a value out of range or off its step answers
     * 400; a source without a key or failing answers 503. Omitting {@code order} uses the source's default.
     */
    @GetMapping("/discover")
    public CatalogDiscovery.Result discover(Authentication auth, @RequestParam MediaType type,
                                            @RequestParam(required = false) Set<MediaGenre> genre,
                                            @RequestParam(required = false) Decade decade,
                                            @RequestParam(required = false) Set<AgeRating> ageRating,
                                            @RequestParam(required = false) Set<Platform> platform,
                                            @RequestParam(required = false) BigDecimal ratingMin,
                                            @RequestParam(required = false) BigDecimal ratingMax,
                                            @RequestParam(required = false) Integer runtimeMin,
                                            @RequestParam(required = false) Integer runtimeMax,
                                            @RequestParam(required = false) Order order,
                                            @RequestParam(required = false) Sort.Direction direction,
                                            @RequestParam(defaultValue = "1") int page) {
        Long user = owner.id(auth);
        CatalogDiscovery.Result found = discovery.discover(new DiscoverQuery(type, genre, decade, ageRating, platform,
            ratingMin, ratingMax, runtimeMin, runtimeMax, order, direction, page));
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
