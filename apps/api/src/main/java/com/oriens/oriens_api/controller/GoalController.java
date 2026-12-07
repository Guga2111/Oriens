package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.entity.dto.work.GoalViews.*;
import com.oriens.oriens_api.entity.dto.work.PatchGoal;
import com.oriens.oriens_api.entity.dto.work.PatchMilestone;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.GoalService;
import com.oriens.oriens_api.service.WorkCreationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/goals")
public class GoalController {
    private final GoalService goals;
    private final WorkOwner owner;
    private final WorkCreationService creation;

    @GetMapping("/user/{userId}/tree")
    public GoalTreeResponse tree(
        Authentication auth,
        @PathVariable Long userId,
        @RequestParam(defaultValue = "28") int windowDays
    ) {
        return goals.tree(owner.matching(auth, userId), windowDays);
    }

    @GetMapping("/user/{userId}/summary")
    public GoalSummaryResponse summary(
        Authentication auth,
        @PathVariable Long userId,
        @RequestParam(defaultValue = "28") int windowDays,
        @RequestParam(defaultValue = "7") int attentionDays,
        @RequestParam(required = false) Long goalId
    ) {
        return goals.summary(owner.matching(auth, userId), windowDays, attentionDays, goalId);
    }

    @PostMapping("/user/{userId}")
    public ResponseEntity<Object> create(
        Authentication auth,
        @PathVariable Long userId,
        @RequestHeader(value = "Idempotency-Key", required = false) String key,
        @RequestBody CreateGoal command
    ) {
        Long user = owner.matching(auth, userId);
        return WorkHttp.created(creation.create(user, "goal:create", key, command, () -> {
            GoalView created = goals.createGoal(user, command);
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, id -> goals.goalExists(user, id)));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<GoalView> patch(
        Authentication auth,
        @PathVariable Long id,
        @RequestHeader(value = "If-Match", required = false) String match,
        @RequestBody PatchGoal command
    ) {
        Long expected = WorkHttp.version(match);
        if (command != null && command.getVersion() != null) WorkHttp.agree(match, command.getVersion());
        GoalView updated = goals.patchGoal(owner.id(auth), id, expected, command);
        return WorkHttp.ok(updated, updated.version());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<GoalDeletion> delete(
        Authentication auth,
        @PathVariable Long id,
        @RequestHeader(value = "If-Match", required = false) String match
    ) {
        GoalDeletion result = goals.deleteGoal(owner.id(auth), id, WorkHttp.version(match));
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{id}/milestones")
    public ResponseEntity<Object> createMilestone(
        Authentication auth,
        @PathVariable Long id,
        @RequestHeader(value = "Idempotency-Key", required = false) String key,
        @RequestBody CreateMilestone command
    ) {
        Long user = owner.id(auth);
        Map<String, Object> receiptPayload = Map.of("goalId", id, "command", command == null ? Map.of() : command);
        return WorkHttp.created(creation.create(user, "milestone:create", key, receiptPayload, () -> {
            MilestoneView created = goals.createMilestone(user, id, command);
            return new WorkCreationService.Created(created, created.version(), created.id());
        }, resourceId -> goals.milestoneExists(user, id, resourceId)));
    }

    @PatchMapping("/{id}/milestones/{milestoneId}")
    public ResponseEntity<MilestoneView> patchMilestone(
        Authentication auth,
        @PathVariable Long id,
        @PathVariable Long milestoneId,
        @RequestHeader(value = "If-Match", required = false) String match,
        @RequestBody PatchMilestone command
    ) {
        Long expected = WorkHttp.version(match);
        if (command != null && command.getVersion() != null) WorkHttp.agree(match, command.getVersion());
        MilestoneView updated = goals.patchMilestone(owner.id(auth), id, milestoneId, expected, command);
        return WorkHttp.ok(updated, updated.version());
    }

    @DeleteMapping("/{id}/milestones/{milestoneId}")
    public ResponseEntity<MilestoneDeletion> deleteMilestone(
        Authentication auth,
        @PathVariable Long id,
        @PathVariable Long milestoneId,
        @RequestHeader(value = "If-Match", required = false) String match
    ) {
        MilestoneDeletion result = goals.deleteMilestone(owner.id(auth), id, milestoneId, WorkHttp.version(match));
        return ResponseEntity.ok(result);
    }

    @PutMapping("/{id}/milestones/order")
    public ResponseEntity<List<MilestoneView>> orderMilestones(
        Authentication auth,
        @PathVariable Long id,
        @RequestHeader(value = "If-Match", required = false) String match,
        @RequestBody OrderMilestones command
    ) {
        var reordered = goals.orderMilestones(owner.id(auth), id, WorkHttp.version(match), command);
        return WorkHttp.ok(reordered.milestones(), reordered.goalVersion());
    }
}
