package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entertainment.application.*;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entertainment.domain.EpisodeRef;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.web.LibraryCommands.*;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.WorkCreationService;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * The account's library: entries, cycles and records. Every route resolves the owner and looks the entry up with it,
 * so an entry, cycle or record of another account answers 404.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment/library")
public class EntertainmentLibraryController {
    private static final String CREATED = "201";

    private final LibraryViews views;
    private final EpisodeGuide guide;
    private final WhereToWatch whereToWatch;
    private final RelatedWorks relatedWorks;
    private final LibraryTracking tracking;
    private final CatalogResolver resolver;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /**
     * Minha lista. Repeat {@code type} and {@code status} to accept several; dates are product dates (America/Recife).
     * Pinned entries always come first. {@code collection} keeps the entries of one collection; another account's is 404.
     */
    @GetMapping
    public PageResponse<LibraryEntryView> list(Authentication auth,
                                               @RequestParam(required = false) List<MediaType> type,
                                               @RequestParam(required = false) List<ConsumptionStatus> status,
                                               @RequestParam(defaultValue = "false") boolean favorite,
                                               @RequestParam(defaultValue = "false") boolean pinned,
                                               @RequestParam(required = false) Integer ratingMin,
                                               @RequestParam(required = false) Integer ratingMax,
                                               @RequestParam(required = false) LocalDate startedFrom,
                                               @RequestParam(required = false) LocalDate startedTo,
                                               @RequestParam(required = false) LocalDate finishedFrom,
                                               @RequestParam(required = false) LocalDate finishedTo,
                                               @RequestParam(required = false) LocalDate activeSince,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(required = false) Long collection,
                                               @RequestParam(defaultValue = "ACTIVITY") LibrarySort sort,
                                               @RequestParam(defaultValue = "DESC") Sort.Direction direction,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "50") int size) {
        LibraryFilter filter = new LibraryFilter(type, status, favorite, pinned, ratingMin, ratingMax, startedFrom, startedTo,
            finishedFrom, finishedTo, activeSince, q, collection, sort, direction);
        return views.page(owner.id(auth), filter, page, size);
    }

    @PostMapping
    @ApiResponse(responseCode = CREATED, content = @Content(schema = @Schema(implementation = LibraryEntryView.class)))
    public ResponseEntity<Object> add(Authentication auth,
                                      @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                      @Valid @RequestBody AddEntry command) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "entertainment:library:create", key, command, () -> {
            LibraryEntryView created = tracking.add(user, command.mediaItemId());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> tracking.entryExists(user, id)));
    }

    /** Opening an entry refreshes its catalog snapshot when it is older than 7 days, outside any transaction. */
    @GetMapping("/{entryId}")
    public ResponseEntity<LibraryEntryView.Detail> detail(Authentication auth, @PathVariable Long entryId) {
        Long user = owner.id(auth);
        LibraryEntryView.Detail detail = views.detail(user, entryId);
        if (resolver.refreshIfStale(detail.media())) detail = views.detail(user, entryId);
        return WorkHttp.ok(detail, detail.entry().version());
    }

    /** Every season of a series or anime with its episodes from the source; 503 when the source does not answer. */
    @GetMapping("/{entryId}/episodes")
    public EpisodeGuide.View episodes(Authentication auth, @PathVariable Long entryId) {
        return guide.guide(owner.id(auth), entryId);
    }

    /**
     * Where to watch a movie, series or anime in Brazil, from JustWatch through the source. No offers when it is not
     * available there; 503 when the source does not answer.
     */
    @GetMapping("/{entryId}/watch-providers")
    public WhereToWatch.View watchProviders(Authentication auth, @PathVariable Long entryId) {
        return whereToWatch.of(owner.id(auth), entryId);
    }

    /**
     * Franquia e trailers of a movie, series or anime: the related works, each with the account's own entry when it has
     * one, and the trailers on YouTube. Both empty when the source has none; 503 when it does not answer.
     */
    @GetMapping("/{entryId}/related")
    public RelatedWorks.View related(Authentication auth, @PathVariable Long entryId) {
        return relatedWorks.of(owner.id(auth), entryId);
    }

    @PatchMapping("/{entryId}")
    public ResponseEntity<LibraryEntryView> patch(Authentication auth, @PathVariable Long entryId,
                                                  @RequestHeader(value = "If-Match", required = false) String match,
                                                  @RequestBody PatchLibraryEntry command) {
        LibraryEntryView entry = tracking.patchEntry(owner.id(auth), entryId, WorkHttp.version(match), command);
        return WorkHttp.ok(entry, entry.version());
    }

    @DeleteMapping("/{entryId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long entryId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        tracking.deleteEntry(owner.id(auth), entryId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /**
     * Reassistir, Rejogar or Reler: opens the next cycle from zero. If-Match carries the entry version, so repeating the
     * call answers 409 instead of opening another cycle; 409 also when the latest cycle is still under way.
     */
    @PostMapping("/{entryId}/cycles")
    public ResponseEntity<LibraryEntryView> startCycle(Authentication auth, @PathVariable Long entryId,
                                                       @RequestHeader(value = "If-Match", required = false) String match) {
        LibraryEntryView entry = tracking.startCycle(owner.id(auth), entryId, WorkHttp.version(match));
        return WorkHttp.ok(entry, entry.version());
    }

    /** Discards the latest cycle (never cycle 1) with its records and quotes. If-Match carries the entry version. */
    @DeleteMapping("/{entryId}/cycles/{cycleId}")
    public ResponseEntity<LibraryEntryView> discardCycle(Authentication auth, @PathVariable Long entryId, @PathVariable Long cycleId,
                                                         @RequestHeader(value = "If-Match", required = false) String match) {
        LibraryEntryView entry = tracking.discardCycle(owner.id(auth), entryId, cycleId, WorkHttp.version(match));
        return WorkHttp.ok(entry, entry.version());
    }

    /** If-Match carries the cycle version. */
    @PatchMapping("/{entryId}/cycles/{cycleId}")
    public ResponseEntity<LibraryEntryView> patchCycle(Authentication auth, @PathVariable Long entryId, @PathVariable Long cycleId,
                                                       @RequestHeader(value = "If-Match", required = false) String match,
                                                       @RequestBody PatchConsumptionCycle command) {
        LibraryEntryView entry = tracking.patchCycle(owner.id(auth), entryId, cycleId, WorkHttp.version(match), command);
        return WorkHttp.ok(entry, entry.version());
    }

    @PostMapping("/{entryId}/episodes")
    public ResponseEntity<LibraryEntryView> markEpisodes(Authentication auth, @PathVariable Long entryId,
                                                         @Valid @RequestBody MarkEpisodes command) {
        LibraryEntryView entry = tracking.markEpisodes(owner.id(auth), entryId,
            command.episodes().stream().map(e -> new EpisodeRef(e.season(), e.episode())).toList(), command.watchedOn());
        return WorkHttp.ok(entry, entry.version());
    }

    @DeleteMapping("/{entryId}/episodes/{season}/{episode}")
    public ResponseEntity<LibraryEntryView> unmarkEpisode(Authentication auth, @PathVariable Long entryId,
                                                          @PathVariable int season, @PathVariable int episode) {
        LibraryEntryView entry = tracking.unmarkEpisode(owner.id(auth), entryId, new EpisodeRef(season, episode));
        return WorkHttp.ok(entry, entry.version());
    }

    @PostMapping("/{entryId}/game-sessions")
    @ApiResponse(responseCode = CREATED, content = @Content(schema = @Schema(implementation = LibraryEntryView.class)))
    public ResponseEntity<Object> addGameSession(Authentication auth, @PathVariable Long entryId,
                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                 @Valid @RequestBody GameSession command) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "entertainment:game-session:create", key,
            Map.of("entryId", entryId, "command", command), () -> {
                LibraryTracking.Logged logged = tracking.addGameSession(user, entryId, command.minutes(), command.platform(), command.playedOn());
                return new WorkCreationService.Created(logged.entry(), logged.entry().version(), logged.recordId());
            }, id -> tracking.recordExists(user, id)));
    }

    @PostMapping("/{entryId}/reading-sessions")
    @ApiResponse(responseCode = CREATED, content = @Content(schema = @Schema(implementation = LibraryEntryView.class)))
    public ResponseEntity<Object> addReadingSession(Authentication auth, @PathVariable Long entryId,
                                                    @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                    @Valid @RequestBody ReadingSession command) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "entertainment:reading-session:create", key,
            Map.of("entryId", entryId, "command", command), () -> {
                LibraryTracking.Logged logged = tracking.addReadingSession(user, entryId, command.startPage(), command.endPage(), command.readOn());
                return new WorkCreationService.Created(logged.entry(), logged.entry().version(), logged.recordId());
            }, id -> tracking.recordExists(user, id)));
    }

    @PostMapping("/{entryId}/watch")
    public ResponseEntity<LibraryEntryView> watch(Authentication auth, @PathVariable Long entryId,
                                                  @Valid @RequestBody Watch command) {
        LibraryEntryView entry = tracking.watch(owner.id(auth), entryId, command.watchedOn());
        return WorkHttp.ok(entry, entry.version());
    }

    @DeleteMapping("/{entryId}/records/{recordId}")
    public ResponseEntity<LibraryEntryView> deleteRecord(Authentication auth, @PathVariable Long entryId, @PathVariable Long recordId) {
        LibraryEntryView entry = tracking.deleteRecord(owner.id(auth), entryId, recordId);
        return WorkHttp.ok(entry, entry.version());
    }
}
