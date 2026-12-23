package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entertainment.application.LibraryQuotes;
import com.oriens.oriens_api.entertainment.application.QuoteView;
import com.oriens.oriens_api.entertainment.web.QuoteCommands.QuoteInput;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.WorkCreationService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Citações e trechos of the account's books, kept by reading cycle. Every route resolves the owner and looks the entry,
 * the cycle and the quote up with it, so any of them from another account answers 404.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment/library/{entryId}")
public class EntertainmentQuoteController {
    private final LibraryQuotes quotes;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** The quotes of every cycle of the entry, latest cycle first. */
    @GetMapping("/quotes")
    public PageResponse<QuoteView> list(Authentication auth, @PathVariable Long entryId,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "50") int size) {
        return quotes.page(owner.id(auth), entryId, page, size);
    }

    @PostMapping("/cycles/{cycleId}/quotes")
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = QuoteView.class)))
    public ResponseEntity<Object> create(Authentication auth, @PathVariable Long entryId, @PathVariable Long cycleId,
                                         @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody QuoteInput command) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "entertainment:quote:create", key,
            Map.of("entryId", entryId, "cycleId", cycleId, "command", command), () -> {
                QuoteView created = quotes.create(user, entryId, cycleId, command.text(), command.page(), command.quotedOn());
                return new WorkCreationService.Created(created, created.version(), created.id());
            }, id -> quotes.exists(user, id)));
    }

    /** Text, page and day together; If-Match carries the quote version. */
    @PutMapping("/quotes/{quoteId}")
    public ResponseEntity<QuoteView> edit(Authentication auth, @PathVariable Long entryId, @PathVariable Long quoteId,
                                          @RequestHeader(value = "If-Match", required = false) String match,
                                          @Valid @RequestBody QuoteInput command) {
        QuoteView view = quotes.edit(owner.id(auth), entryId, quoteId, WorkHttp.version(match), command.text(), command.page(), command.quotedOn());
        return WorkHttp.ok(view, view.version());
    }

    @DeleteMapping("/quotes/{quoteId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long entryId, @PathVariable Long quoteId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        quotes.delete(owner.id(auth), entryId, quoteId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }
}
