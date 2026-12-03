package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.auth.WebSessions;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserCommands;
import com.oriens.oriens_api.entity.dto.UserPreferencesDTO;
import com.oriens.oriens_api.entity.dto.UserView;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.service.UserServiceImpl;
import io.swagger.v3.oas.annotations.Hidden;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/user")
public class UserController {

    private final UserServiceImpl userService;
    private final FileStorageService fileStorageService;
    private final WorkOwner owner;
    private final boolean registrationEnabled;
    private final ObjectProvider<WebSessions> webSessions;

    public UserController(
            UserServiceImpl userService,
            FileStorageService fileStorageService,
            WorkOwner owner,
            @Value("${oriens.auth.registration-enabled:true}") boolean registrationEnabled,
            ObjectProvider<WebSessions> webSessions) {
        this.userService = userService;
        this.fileStorageService = fileStorageService;
        this.owner = owner;
        this.registrationEnabled = registrationEnabled;
        this.webSessions = webSessions;
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserView> getUserById (Authentication auth, @PathVariable Long id) {
        return new ResponseEntity<>(UserView.of(userService.getUser(owner.matching(auth, id))), HttpStatus.OK);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<UserView> updatePhoneNumber(Authentication auth, @PathVariable Long id, @RequestBody UserCommands.PhoneNumberChange body) {
        Long ownerId = owner.matching(auth, id);
        if (!body.has("phoneNumber")) {
            return ResponseEntity.badRequest().build();
        }
        String value = body.getPhoneNumber();
        if (value != null && !value.matches("\\+[1-9][0-9]{1,14}")) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(UserView.of(userService.updatePhoneNumber(ownerId, value)));
    }

    // Only resolves the caller's own account: looking up other users by e-mail would allow enumeration.
    @GetMapping
    public ResponseEntity<UserView> getUserByEmail (Authentication auth, @RequestParam String email) {
        User user = userService.getUser(owner.id(auth));
        if (!user.getEmail().equalsIgnoreCase(email.trim())) {
            throw new WorkDomainException("NOT_FOUND", null, "Recurso não encontrado.");
        }
        return new ResponseEntity<>(UserView.of(user), HttpStatus.OK);
    }

    @GetMapping("/{id}/preferences")
    public ResponseEntity<UserPreferencesDTO> getUserPreferences (Authentication auth, @PathVariable Long id) {
        return new ResponseEntity<>(userService.getUserPreferences(owner.matching(auth, id)), HttpStatus.OK);
    }

    @PatchMapping("/{id}/preferences")
    public ResponseEntity<UserPreferencesDTO> updateUserPreferences (Authentication auth, @PathVariable Long id, @RequestBody UserPreferencesDTO userPreferencesDTO) {
        return new ResponseEntity<>(userService.updateUserPreferences(owner.matching(auth, id), userPreferencesDTO), HttpStatus.OK);
    }

    @PostMapping("/register")
    public ResponseEntity<Void> saveUser (@Valid @RequestBody UserCommands.Register user) {
        if (!registrationEnabled) {
            throw new WorkDomainException("FORBIDDEN", null, "Cadastro público desativado.");
        }
        User registration = new User();
        registration.setName(user.name());
        registration.setEmail(user.email());
        registration.setPassword(user.password());
        registration.setPhoneNumber(user.phoneNumber());
        userService.saveUser(registration);
        return new ResponseEntity<>(HttpStatus.CREATED);
    }

    @PutMapping("/{id}/avatar")
    public ResponseEntity<?> uploadProfileAvatar (
            Authentication auth,
            @PathVariable Long id,
            @RequestParam("profileImage")MultipartFile file
            ) throws IOException {
        Long ownerId = owner.matching(auth, id);

        try {
            String fileName = fileStorageService.storeFile(file, ownerId);

            String fileUrl = ServletUriComponentsBuilder.fromCurrentContextPath()
                    .path("/profile-pictures/")
                    .path(fileName)
                    .toUriString();

            userService.updateProfileImageUrl(ownerId, fileUrl);

            Map<String, String> response = new HashMap<>();
            response.put("profileImageUrl", fileUrl);

            return new ResponseEntity<>(response, HttpStatus.OK);
        } catch (IOException e) {
            return new ResponseEntity<>("Fail to save image.", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser (Authentication auth, @PathVariable Long id,
                                            HttpServletRequest request, HttpServletResponse response) {
        userService.deleteUser(owner.matching(auth, id));
        // The service already removed every session row of the account; this also expires the caller's cookie.
        webSessions.ifAvailable(sessions -> sessions.endCurrent(request, response));
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    // Admin endpoints
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/all-users")
    public ResponseEntity<List<UserView>> getAllUsers () {
        List<UserView> users = userService.getUsers().stream().map(UserView::of).toList();
        return new ResponseEntity<>(users, HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/admin/{userId}/role/{role}")
    public ResponseEntity<UserView> updateUserRole (
            @PathVariable Long userId,
            @PathVariable String role) {
        try {
            UserRole userRole = UserRole.valueOf(role.toUpperCase());
            UserView updatedUser = UserView.of(userService.updateUserRole(userId, userRole));
            return new ResponseEntity<>(updatedUser, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }

    // Retired: provisioning an administrator is a maintenance operation. Denied in SecurityConfig, so not in the contract.
    @Hidden
    @PostMapping("/init-admin")
    public ResponseEntity<Void> initFirstAdmin() {
        return ResponseEntity.status(HttpStatus.GONE).build();
    }

}
