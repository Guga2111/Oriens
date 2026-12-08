package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.application.CatalogResolver;
import com.oriens.oriens_api.entertainment.application.CatalogSearch;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult;
import com.oriens.oriens_api.entertainment.application.MediaItemView;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.security.WorkOwner;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Set;

/** Shared catalog: any signed-in account may search and resolve; the catalog has no owner. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment")
public class EntertainmentCatalogController {
    private final CatalogSearch search;
    private final CatalogResolver resolver;
    private final WorkOwner owner;

    @GetMapping("/search")
    public CatalogSearchResult search(Authentication auth, @RequestParam String q,
                                      @RequestParam(required = false) Set<MediaType> types) {
        owner.id(auth);
        return search.search(q, types);
    }

    @PostMapping("/items/resolve")
    public MediaItemView resolve(Authentication auth, @Valid @RequestBody ResolveMediaItem command) {
        owner.id(auth);
        return resolver.resolve(command.type(), new ExternalRef(command.provider(), command.externalId()));
    }
}
