package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entertainment.application.HistoryFilter;
import com.oriens.oriens_api.entertainment.application.HistoryRecordView;
import com.oriens.oriens_api.entertainment.application.LibraryHistory;
import com.oriens.oriens_api.entertainment.application.LibraryTracking;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.web.LibraryCommands.RedateRecord;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.security.WorkOwner;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * Histórico: the account's consumption records, newest first, with date edits and removals. A record of another
 * account answers 404; If-Match carries the version of the record's cycle.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment/history")
public class EntertainmentHistoryController {
    private final LibraryHistory history;
    private final LibraryTracking tracking;
    private final WorkOwner owner;

    /** {@code from} and {@code to} are product dates (America/Recife), both inclusive; repeat {@code type} for several. */
    @GetMapping
    public PageResponse<HistoryRecordView> list(Authentication auth,
                                                @RequestParam(required = false) LocalDate from,
                                                @RequestParam(required = false) LocalDate to,
                                                @RequestParam(required = false) List<MediaType> type,
                                                @RequestParam(required = false) String q,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "50") int size) {
        return history.page(owner.id(auth), new HistoryFilter(from, to, type, q), page, size);
    }

    /** Moves a progress record to another day and recalculates its cycle in the same transaction. */
    @PatchMapping("/{recordId}")
    public ResponseEntity<HistoryRecordView> redate(Authentication auth, @PathVariable Long recordId,
                                                    @RequestHeader(value = "If-Match", required = false) String match,
                                                    @Valid @RequestBody RedateRecord command) {
        Long user = owner.id(auth);
        tracking.redateRecord(user, recordId, WorkHttp.version(match), command.occurredOn());
        HistoryRecordView view = history.record(user, recordId);
        return WorkHttp.ok(view, view.cycleVersion());
    }

    /** Removes a progress record and recalculates its cycle in the same transaction. */
    @DeleteMapping("/{recordId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long recordId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        tracking.removeRecord(owner.id(auth), recordId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }
}
