package com.oriens.oriens_api.service;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserPreferencesDTO;
import com.oriens.oriens_api.entity.dto.UserRoleTotals;
import com.oriens.oriens_api.entity.enums.UserRole;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface UserService {

    User getUser (Long id);
    User updatePhoneNumber(Long id, String phoneNumber);
    User getUser(String email);

    UserPreferencesDTO getUserPreferences (Long id);

    UserPreferencesDTO updateUserPreferences (Long id, UserPreferencesDTO userPreferencesDTO);

    Page<User> getUsers (Pageable pageable);
    UserRoleTotals getRoleTotals ();
    User saveUser (User user);

    User updateUser (Long id ); //add the info i wanna update

    void updateProfileImageUrl (Long userId, String imageUrl);

    void deleteUser (Long id);

    User updateUserRole (Long userId, UserRole role);
}
