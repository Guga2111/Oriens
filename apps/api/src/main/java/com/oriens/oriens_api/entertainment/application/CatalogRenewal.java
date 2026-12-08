package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.MediaExternalRefRepository.StaleRef;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.exception.WorkDomainException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

/**
 * Renews the snapshots of one source fetched before a cutoff, one item at a time through the resolver: each source
 * call happens outside any transaction and each item is written in its own. A failing item keeps its snapshot.
 */
@Service
@RequiredArgsConstructor
public class CatalogRenewal {
    static final int BATCH = 100;

    private final MediaExternalRefRepository refs;
    private final CatalogResolver resolver;

    /** Items renewed, no longer known by the source, and left stale because the source failed. */
    public record Outcome(int renewed, int missing, int failed) {}

    public Outcome renew(String provider, Instant cutoff, int max) {
        int renewed = 0, missing = 0, failed = 0;
        long after = 0;
        while (renewed + missing + failed < max) {
            List<StaleRef> batch = refs.stale(provider, cutoff, after,
                PageRequest.of(0, Math.min(BATCH, max - renewed - missing - failed)));
            if (batch.isEmpty()) break;
            for (StaleRef stale : batch) {
                after = stale.id();
                try {
                    resolver.refresh(stale.type(), new ExternalRef(stale.provider(), stale.externalId()));
                    renewed++;
                } catch (WorkDomainException e) {
                    if ("NOT_FOUND".equals(e.getCode())) missing++;
                    else failed++;
                }
            }
        }
        return new Outcome(renewed, missing, failed);
    }
}
