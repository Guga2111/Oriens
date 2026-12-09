package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.entertainment.application.LibrarySummary;
import com.oriens.oriens_api.entertainment.application.LibrarySummaryView;
import com.oriens.oriens_api.entertainment.application.SummaryPeriod;
import com.oriens.oriens_api.security.WorkOwner;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Resumo: the signed-in account's figures only; another account's records never enter them. */
@RestController
@RequiredArgsConstructor
public class EntertainmentSummaryController {
    private final LibrarySummary summary;
    private final WorkOwner owner;

    /** The month or year so far, or the whole history, on the product's today (America/Recife). */
    @GetMapping("/entertainment/summary")
    public LibrarySummaryView summary(Authentication auth, @RequestParam(defaultValue = "MONTH") SummaryPeriod period) {
        return summary.summary(owner.id(auth), period);
    }
}
