package com.oriens.oriens_api.health.web;

import com.oriens.oriens_api.health.application.HealthEvolutions;
import com.oriens.oriens_api.health.application.HealthSummaries;
import com.oriens.oriens_api.health.application.OverviewViews.EvolutionView;
import com.oriens.oriens_api.health.application.OverviewViews.SummaryView;
import com.oriens.oriens_api.security.WorkOwner;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/** The food, the water, the weight and the workouts of an account put together. The days are those of America/Recife. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/health")
public class HealthOverviewController {
    private final HealthSummaries summaries;
    private final HealthEvolutions evolutions;
    private final WorkOwner owner;

    @GetMapping("/summary")
    public SummaryView summary(Authentication auth) {
        return summaries.now(owner.id(auth));
    }

    /** A period of up to 366 days, both ends included and never after today; by default the last 90. */
    @GetMapping("/evolution")
    public EvolutionView evolution(Authentication auth,
                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return evolutions.of(owner.id(auth), startDate, endDate);
    }
}
