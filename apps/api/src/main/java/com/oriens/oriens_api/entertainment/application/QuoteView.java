package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CycleQuote;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

/** A quote with the cycle it belongs to; {@code version} goes to the If-Match of an edit or a removal. */
@Schema(name = "EntertainmentQuote")
public record QuoteView(Long id, long version, Long cycleId, int cycleNumber, String text, Integer page, LocalDate quotedOn) {
    static QuoteView of(CycleQuote quote, int cycleNumber) {
        return new QuoteView(quote.getId(), quote.getVersion(), quote.getCycleId(), cycleNumber, quote.getText(),
            quote.getPage(), quote.getQuotedOn());
    }
}
