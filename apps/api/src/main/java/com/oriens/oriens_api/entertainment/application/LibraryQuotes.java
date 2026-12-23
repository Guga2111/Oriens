package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.CycleQuoteRepository.Numbered;
import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.exception.WorkDomainException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;

/**
 * Citações e trechos of a book's reading cycles. A new quote moves the entry's version, so discarding the cycle or
 * removing the entry from a page that does not show the quote yet answers 409 instead of erasing it unseen.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class LibraryQuotes {
    private final CycleQuoteRepository quotes;
    private final LibraryEntryRepository entries;
    private final ConsumptionCycleRepository cycles;
    private final MediaItemRepository items;
    private final EntityManager em;
    private final Clock clock;

    /** The quotes of every cycle of the entry, latest cycle first and then the most recent day. */
    @Transactional(readOnly = true)
    public PageResponse<QuoteView> page(Long owner, Long entryId, int page, int size) {
        PageRequest request = LibraryViews.pageRequest(page, size);
        if (!entries.existsByIdAndUserId(entryId, owner)) throw LibraryViews.missing();
        Page<Numbered> found = quotes.ofEntry(owner, entryId, request);
        return PageResponse.of(found.map(q -> QuoteView.of(q.quote(), q.cycleNumber())).getContent(), request, found.getTotalElements());
    }

    @Transactional(readOnly = true)
    public boolean exists(Long owner, Long quoteId) {
        return quotes.existsByIdAndUserId(quoteId, owner);
    }

    /** Without a day, the quote is of today. */
    public QuoteView create(Long owner, Long entryId, Long cycleId, String text, Integer page, LocalDate quotedOn) {
        LibraryEntry entry = entries.lockOwned(entryId, owner).orElseThrow(LibraryViews::missing);
        ConsumptionCycle cycle = cycles.lockOwned(cycleId, entryId, owner).orElseThrow(LibraryViews::missing);
        MediaItem item = items.findById(entry.getMediaItemId()).orElseThrow(LibraryViews::missing);
        LibraryTracking.requireType(item, MediaType.BOOK, "text");
        LocalDate on = LibraryTracking.date(quotedOn, LibraryViews.today(clock), "quotedOn");
        CycleQuote quote = quotes.save(new CycleQuote(cycle, text, page, on, clock.instant()));
        em.lock(entry, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        em.flush();
        return QuoteView.of(quote, cycle.getNumber());
    }

    /** Replaces the text, the page and the day; without a day, the quote keeps its own. */
    public QuoteView edit(Long owner, Long entryId, Long quoteId, long expectedVersion, String text, Integer page, LocalDate quotedOn) {
        CycleQuote quote = lock(owner, entryId, quoteId, expectedVersion);
        LocalDate on = quotedOn == null ? quote.getQuotedOn() : LibraryTracking.date(quotedOn, LibraryViews.today(clock), "quotedOn");
        quote.rewrite(text, page, on);
        em.flush();
        return QuoteView.of(quote, cycles.findById(quote.getCycleId()).orElseThrow(LibraryQuotes::missing).getNumber());
    }

    public void delete(Long owner, Long entryId, Long quoteId, long expectedVersion) {
        quotes.delete(lock(owner, entryId, quoteId, expectedVersion));
        em.flush();
    }

    private CycleQuote lock(Long owner, Long entryId, Long quoteId, long expectedVersion) {
        CycleQuote quote = quotes.lockOwned(quoteId, entryId, owner).orElseThrow(LibraryQuotes::missing);
        LibraryTracking.checkVersion(quote.getVersion(), expectedVersion);
        return quote;
    }

    private static WorkDomainException missing() {
        return new WorkDomainException("NOT_FOUND", null, "Citação não encontrada.");
    }
}
