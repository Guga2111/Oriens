package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.Notification;
import java.time.LocalDateTime;

/** Notification as the API returns it: the entity fields without the owning user. */
public record NotificationView(Long id, String message, String linkTo, LocalDateTime createdAt, boolean read) {
    public static NotificationView of(Notification n) {
        return new NotificationView(n.getId(), n.getMessage(), n.getLinkTo(), n.getCreatedAt(), n.isRead());
    }
}
