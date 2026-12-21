package com.oriens.oriens_api.entertainment.web;

import com.oriens.oriens_api.controller.WorkHttp;
import com.oriens.oriens_api.entertainment.application.CollectionView;
import com.oriens.oriens_api.entertainment.application.CollectionViews;
import com.oriens.oriens_api.entertainment.application.LibraryCollections;
import com.oriens.oriens_api.entertainment.web.CollectionCommands.AddItem;
import com.oriens.oriens_api.entertainment.web.CollectionCommands.CollectionInput;
import com.oriens.oriens_api.entertainment.web.CollectionCommands.Reorder;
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

/**
 * The account's collections. Every route resolves the owner and looks the collection, item and entry up with it, so
 * any of them from another account answers 404. Adding and removing items never changes the entry itself.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/entertainment/collections")
public class EntertainmentCollectionController {
    private final CollectionViews views;
    private final LibraryCollections collections;
    private final WorkCreationService creation;
    private final WorkOwner owner;

    /** Oldest first, each with its item count, media types and the first four covers. */
    @GetMapping
    public PageResponse<CollectionView> list(Authentication auth,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "50") int size) {
        return views.page(owner.id(auth), page, size);
    }

    @PostMapping
    @ApiResponse(responseCode = "201", content = @Content(schema = @Schema(implementation = CollectionView.class)))
    public ResponseEntity<Object> create(Authentication auth,
                                         @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                         @Valid @RequestBody CollectionInput command) {
        Long user = owner.id(auth);
        return WorkHttp.created(creation.create(user, "entertainment:collection:create", key, command, () -> {
            CollectionView created = collections.create(user, command.name(), command.description());
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> collections.exists(user, id)));
    }

    @GetMapping("/{collectionId}")
    public ResponseEntity<CollectionView.Detail> detail(Authentication auth, @PathVariable Long collectionId) {
        CollectionView.Detail detail = views.detail(owner.id(auth), collectionId);
        return WorkHttp.ok(detail, detail.collection().version());
    }

    /** Name and description together; If-Match carries the collection version. */
    @PutMapping("/{collectionId}")
    public ResponseEntity<CollectionView> rename(Authentication auth, @PathVariable Long collectionId,
                                                 @RequestHeader(value = "If-Match", required = false) String match,
                                                 @Valid @RequestBody CollectionInput command) {
        CollectionView view = collections.rename(owner.id(auth), collectionId, WorkHttp.version(match), command.name(), command.description());
        return WorkHttp.ok(view, view.version());
    }

    /** Removes the collection and its items, never the entries. */
    @DeleteMapping("/{collectionId}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long collectionId,
                                       @RequestHeader(value = "If-Match", required = false) String match) {
        collections.delete(owner.id(auth), collectionId, WorkHttp.version(match));
        return ResponseEntity.noContent().build();
    }

    /** Idempotent: repeating the call leaves the entry once, where it already was. */
    @PostMapping("/{collectionId}/items")
    public ResponseEntity<CollectionView> addItem(Authentication auth, @PathVariable Long collectionId,
                                                  @Valid @RequestBody AddItem command) {
        CollectionView view = collections.addItem(owner.id(auth), collectionId, command.entryId());
        return WorkHttp.ok(view, view.version());
    }

    @DeleteMapping("/{collectionId}/items/{entryId}")
    public ResponseEntity<CollectionView.Detail> removeItem(Authentication auth, @PathVariable Long collectionId,
                                                            @PathVariable Long entryId) {
        CollectionView.Detail detail = collections.removeItem(owner.id(auth), collectionId, entryId);
        return WorkHttp.ok(detail, detail.collection().version());
    }

    /** The manual order. If-Match carries the collection version; a stale one answers 409 and keeps the order. */
    @PutMapping("/{collectionId}/order")
    public ResponseEntity<CollectionView.Detail> reorder(Authentication auth, @PathVariable Long collectionId,
                                                         @RequestHeader(value = "If-Match", required = false) String match,
                                                         @Valid @RequestBody Reorder command) {
        CollectionView.Detail detail = collections.reorder(owner.id(auth), collectionId, WorkHttp.version(match), command.entryIds());
        return WorkHttp.ok(detail, detail.collection().version());
    }
}
