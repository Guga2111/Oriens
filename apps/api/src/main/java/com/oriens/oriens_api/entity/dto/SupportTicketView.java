package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.SupportTicket;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import java.time.LocalDateTime;

/** Support ticket as the API returns it; same fields and order the entity used to serialize. */
public record SupportTicketView(Long id, String subject, String message, String userEmail, TicketStatus status,
                                Priority priority, LocalDateTime createdAt, LocalDateTime updatedAt) {
    public static SupportTicketView of(SupportTicket t) {
        return new SupportTicketView(t.getId(), t.getSubject(), t.getMessage(), t.getUserEmail(), t.getStatus(),
            t.getPriority(), t.getCreatedAt(), t.getUpdatedAt());
    }
}
