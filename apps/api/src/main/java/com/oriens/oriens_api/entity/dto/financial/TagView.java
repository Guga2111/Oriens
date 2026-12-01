package com.oriens.oriens_api.entity.dto.financial;

import com.oriens.oriens_api.entity.Tag;
import java.time.LocalDateTime;

/** Tag returned on creation; same fields and order the entity used to serialize. */
public record TagView(Long id, Long userId, String name, String color, Boolean isDefault, Boolean allowNegative,
                      String systemKey, LocalDateTime createdAt) {
    public static TagView of(Tag t) {
        return new TagView(t.getId(), t.getUserId(), t.getName(), t.getColor(), t.getIsDefault(), t.getAllowNegative(),
            t.getSystemKey(), t.getCreatedAt());
    }
}
