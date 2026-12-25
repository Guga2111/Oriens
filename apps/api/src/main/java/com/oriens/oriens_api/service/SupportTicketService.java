package com.oriens.oriens_api.service;

import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.dto.SupportDashboardStatsDTO;
import com.oriens.oriens_api.entity.dto.SupportTicketDTO;
import com.oriens.oriens_api.entity.enums.TicketStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SupportTicketService {

    SupportTicket createTicket(Long userId, SupportTicketDTO supportTicketDTO);

    SupportTicket getTicketById(Long ownerId, Long ticketId);

    SupportTicket updateTicketStatus(Long ticketId, TicketStatus newStatus);

    SupportTicket updateTicketPriority(Long ticketId, Integer priority);

    /** Every user's tickets; a null status does not filter. */
    Page<SupportTicket> getTickets(TicketStatus status, Pageable pageable);

    long countOpenTicketsByUserId(Long userId);

    SupportDashboardStatsDTO getDashboardStats();
}
