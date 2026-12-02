package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import java.time.LocalDateTime;

/**
 * Account as the API returns it. Same fields and order as the entity, without "tasks": the entity serialized
 * every task of the user, and of every user in the admin list (task #179, approved contract break).
 */
public record UserView(Long id, String name, String email, String profileImageUrl, String phoneNumber,
                       Preferences userPreferences, LocalDateTime createdAt, UserRole role) {

    /** Writes nulls like the embedded entity did; UserPreferencesDTO omits them. */
    public record Preferences(Boolean notifications, Boolean sound, String theme, String taskView) {
        static Preferences of(UserPreferences p) {
            return p == null ? null : new Preferences(p.getNotifications(), p.getSound(), p.getTheme(), p.getTaskView());
        }
    }

    public static UserView of(User u) {
        return new UserView(u.getId(), u.getName(), u.getEmail(), u.getProfileImageUrl(), u.getPhoneNumber(),
            Preferences.of(u.getUserPreferences()), u.getCreatedAt(), u.getRole());
    }
}
