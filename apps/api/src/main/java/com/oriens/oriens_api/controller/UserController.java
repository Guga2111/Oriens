package com.oriens.oriens_api.controller;

import com.oriens.oriens_api.auth.WebSessions;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.entity.dto.UserCommands;
import com.oriens.oriens_api.entity.dto.UserPreferencesDTO;
import com.oriens.oriens_api.entity.dto.UserRoleTotals;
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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/user")
public class UserController {
    public record ProfileImage(String profileImageUrl) {}

    private final UserServiceImpl userService;
    private final FileStorageService fileStorageService;
    private final WorkOwner owner;
    private final boolean registrationEnabled;
    private final WebSessions webSessions;
    private final PublicImageUrls imageUrls;

    public UserController(
            UserServiceImpl userService,
            FileStorageService fileStorageService,
            WorkOwner owner,
            @Value("${oriens.auth.registration-enabled:true}") boolean registrationEnabled,
            WebSessions webSessions,
            PublicImageUrls imageUrls) {
        this.userService = userService;
        this.fileStorageService = fileStorageService;
        this.owner = owner;
        this.registrationEnabled = registrationEnabled;
        this.webSessions = webSessions;
        this.imageUrls = imageUrls;
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserView> getUserById (Authentication auth, @PathVariable Long id) {
        return new ResponseEntity<>(UserView.of(userService.getUser(owner.matching(auth, id))), HttpStatus.OK);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<UserView> updatePhoneNumber(Authentication auth, @PathVariable Long id, @RequestBody UserCommands.PhoneNumberChange body) {
        Long ownerId = owner.matching(auth, id);
        if (!body.has("phoneNumber")) {
            throw new WorkDomainException("INVALID_REQUEST", "phoneNumber", "Informe o telefone.");
        }
        String value = body.getPhoneNumber();
        if (value != null && !value.matches("\\+[1-9][0-9]{1,14}")) {
            throw new WorkDomainException("INVALID_REQUEST", "phoneNumber", "Informe o telefone com código do país, como +5581999999999.");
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
    public ResponseEntity<ProfileImage> uploadProfileAvatar (
            Authentication auth,
            @PathVariable Long id,
            @RequestParam("profileImage")MultipartFile file
            ) throws IOException {
        Long ownerId = owner.matching(auth, id);

        String fileUrl = imageUrls.profilePicture(fileStorageService.storeFile(file, ownerId));
        userService.updateProfileImageUrl(ownerId, fileUrl);
        return ResponseEntity.ok(new ProfileImage(fileUrl));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser (Authentication auth, @PathVariable Long id,
                                            HttpServletRequest request, HttpServletResponse response) {
        userService.deleteUser(owner.matching(auth, id));
        // The service already removed every session row of the account; this also expires the caller's cookie.
        webSessions.endCurrent(request, response);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    // Admin endpoints
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/all-users")
    public PageResponse<UserView> getAllUsers (
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(userService.getUsers(WorkPagination.fixed(page, size, 100, Sort.by("id"))).map(UserView::of));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/stats")
    public UserRoleTotals getUserTotals () {
        return userService.getRoleTotals();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/admin/{userId}/role/{role}")
    public ResponseEntity<UserView> updateUserRole (
            @PathVariable Long userId,
            @PathVariable String role) {
        UserRole userRole;
        try {
            userRole = UserRole.valueOf(role.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new WorkDomainException("INVALID_REQUEST", "role", "Papel inválido.");
        }
        return ResponseEntity.ok(UserView.of(userService.updateUserRole(userId, userRole)));
    }

    // Retired: provisioning an administrator is a maintenance operation. Denied in SecurityConfig, so not in the contract.
    @Hidden
    @PostMapping("/init-admin")
    public ResponseEntity<Void> initFirstAdmin() {
        throw new WorkDomainException("RESOURCE_GONE", null, "Este recurso foi desativado.");
    }

}
