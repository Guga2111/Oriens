package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.entity.dto.SupportDashboardStatsDTO;
import com.oriens.oriens_api.entity.dto.SupportTicketDTO;
import com.oriens.oriens_api.entity.dto.SupportTicketView;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.SupportTicketService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@AllArgsConstructor
@RestController
@RequestMapping("/support")
public class SupportController {

    private final SupportTicketService supportTicketService;
    private final WorkOwner owner;

    @PostMapping("/user/{userId}/ticket")
    public ResponseEntity<SupportTicketView> createSupportTicket(
            Authentication auth,
            @PathVariable Long userId,
            @Valid @RequestBody SupportTicketDTO supportTicketDTO) {
        Long ownerId = owner.matching(auth, userId);
        SupportTicketView ticket = SupportTicketView.of(supportTicketService.createTicket(ownerId, supportTicketDTO));
        return new ResponseEntity<>(ticket, HttpStatus.CREATED);
    }

    @GetMapping("/ticket/{ticketId}")
    public ResponseEntity<SupportTicketView> getTicketById(Authentication auth, @PathVariable Long ticketId) {
        SupportTicketView ticket = SupportTicketView.of(supportTicketService.getTicketById(owner.id(auth), ticketId));
        return new ResponseEntity<>(ticket, HttpStatus.OK);
    }

    @GetMapping("/user/{userId}/tickets")
    public ResponseEntity<List<SupportTicketView>> getUserTickets(Authentication auth, @PathVariable Long userId) {
        Long ownerId = owner.matching(auth, userId);
        List<SupportTicketView> tickets = supportTicketService.getTicketsByUserId(ownerId).stream().map(SupportTicketView::of).toList();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    @GetMapping("/user/{userId}/tickets/status/{status}")
    public ResponseEntity<List<SupportTicketView>> getUserTicketsByStatus(
            Authentication auth,
            @PathVariable Long userId,
            @PathVariable TicketStatus status) {
        Long ownerId = owner.matching(auth, userId);
        List<SupportTicketView> tickets = supportTicketService.getTicketsByUserIdAndStatus(ownerId, status).stream().map(SupportTicketView::of).toList();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/ticket/{ticketId}/status")
    public ResponseEntity<SupportTicketView> updateTicketStatus(
            @PathVariable Long ticketId,
            @RequestParam TicketStatus status) {
        SupportTicketView ticket = SupportTicketView.of(supportTicketService.updateTicketStatus(ticketId, status));
        return new ResponseEntity<>(ticket, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/ticket/{ticketId}/priority")
    public ResponseEntity<SupportTicketView> updateTicketPriority(
            @PathVariable Long ticketId,
            @RequestParam Integer priority) {
        SupportTicketView ticket = SupportTicketView.of(supportTicketService.updateTicketPriority(ticketId, priority));
        return new ResponseEntity<>(ticket, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/tickets/admin")
    public ResponseEntity<List<SupportTicketView>> getAllTickets() {
        List<SupportTicketView> tickets = supportTicketService.getAllTickets().stream().map(SupportTicketView::of).toList();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    @GetMapping("/user/{userId}/tickets/count/open")
    public ResponseEntity<Long> countOpenTickets(Authentication auth, @PathVariable Long userId) {
        Long ownerId = owner.matching(auth, userId);
        long count = supportTicketService.countOpenTicketsByUserId(ownerId);
        return new ResponseEntity<>(count, HttpStatus.OK);
    }

    // Admin endpoints
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/tickets")
    public ResponseEntity<List<SupportTicketView>> getAllTicketsAdmin() {
        List<SupportTicketView> tickets = supportTicketService.getAllTickets().stream().map(SupportTicketView::of).toList();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/tickets/status/{status}")
    public ResponseEntity<List<SupportTicketView>> getTicketsByStatusAdmin(@PathVariable TicketStatus status) {
        List<SupportTicketView> tickets = supportTicketService.getTicketsByStatus(status).stream().map(SupportTicketView::of).toList();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/stats")
    public ResponseEntity<SupportDashboardStatsDTO> getDashboardStats() {
        SupportDashboardStatsDTO stats = supportTicketService.getDashboardStats();
        return new ResponseEntity<>(stats, HttpStatus.OK);
    }
}
