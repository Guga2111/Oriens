package com.oriens.oriens_api.service;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserPreferencesDTO;
import com.oriens.oriens_api.entity.dto.UserRoleTotals;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.events.UserAccessChangedEvent;
import com.oriens.oriens_api.events.UserCreatedEvent;
import com.oriens.oriens_api.exception.UserNotFoundException;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {
    private static final java.util.Set<String> THEMES = java.util.Set.of("light", "dark", "system");
    private static final java.util.Set<String> TASK_VIEWS = java.util.Set.of("peek", "modal", "full");


    private final BCryptPasswordEncoder bCryptPasswordEncoder;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final AccountDeletion accountDeletion;
    private final TransactionTemplate tx;

    @Override
    public User getUser(Long id) {
        return unwrapUser(userRepository.findById(id), id);
    }

    @Override
    public User updatePhoneNumber(Long id, String phoneNumber) {
        User user = unwrapUser(userRepository.findById(id), id);
        user.setPhoneNumber(phoneNumber);
        return userRepository.save(user);
    }

    @Override
    public User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UserNotFoundException(email));
    }

    @Override
    public Page<User> getUsers(Pageable pageable) {
        return userRepository.findAll(pageable);
    }

    @Override
    public UserRoleTotals getRoleTotals() {
        return userRepository.countByRole();
    }

    @Override
    public UserPreferencesDTO getUserPreferences(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException(id));

        UserPreferences userPreferences = user.getUserPreferences();
        if (userPreferences == null) {
            userPreferences = new UserPreferences(true, true, "light", null);
        }

        return UserPreferencesDTO.builder()
                .notifications(userPreferences.getNotifications())
                .sound(userPreferences.getSound())
                .theme(userPreferences.getTheme())
                .taskView(userPreferences.getTaskView() == null ? "peek" : userPreferences.getTaskView())
                .build();
    }

    @Override
    public User saveUser(User user) {

        user.setId(null);
        user.setRole(UserRole.USER);
        user.setEmail(user.getEmail().trim().toLowerCase(java.util.Locale.ROOT));
        if (userRepository.findByEmail(user.getEmail()).isPresent()) {
            throw new IllegalStateException("This email already exists!");
        }

        user.setPassword(bCryptPasswordEncoder.encode(user.getPassword()));
        user.setEmail(user.getEmail().toLowerCase());

        User saved = userRepository.save(user);

        eventPublisher.publishEvent(new UserCreatedEvent(this, saved.getId()));

        return saved;
    }

    @Override
    public User updateUser(Long id) {
        User user = unwrapUser(userRepository.findById(id), id);

        // updating logic here

        return userRepository.save(user);
    }

    @Override
    public UserPreferencesDTO updateUserPreferences(Long id, UserPreferencesDTO userPreferencesDTO) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException(id));

        UserPreferences userPreferences = user.getUserPreferences();
        if (userPreferences == null) {
            userPreferences = new UserPreferences();
        }

        String theme = userPreferencesDTO.getTheme();
        if (theme != null && THEMES.contains(theme)) {
            userPreferences.setTheme(theme);
        }

        String taskView = userPreferencesDTO.getTaskView();
        if (taskView != null && TASK_VIEWS.contains(taskView)) {
            userPreferences.setTaskView(taskView);
        }

        if (userPreferencesDTO.getNotifications() != null) {
            userPreferences.setNotifications(userPreferencesDTO.getNotifications());
        }

        if (userPreferencesDTO.getSound() != null) {
            userPreferences.setSound(userPreferencesDTO.getSound());
        }

        user.setUserPreferences(userPreferences);
        userRepository.save(user);

        return UserPreferencesDTO.builder()
                .notifications(userPreferences.getNotifications())
                .sound(userPreferences.getSound())
                .theme(userPreferences.getTheme())
                .taskView(userPreferences.getTaskView() == null ? "peek" : userPreferences.getTaskView())
                .build();
    }

    @Override
    public void updateProfileImageUrl(Long userId, String imageUrl) {
        User user = unwrapUser(userRepository.findById(userId), userId);
        user.setProfileImageUrl(imageUrl);
        userRepository.save(user);
    }

    @Override
    public void deleteUser(Long id) {
        accountDeletion.delete(id);
        // After the commit, so the session of a login that still found the account goes too.
        eventPublisher.publishEvent(new UserAccessChangedEvent(id));
    }

    @Override
    public User updateUserRole(Long userId, UserRole role) {
        User saved = tx.execute(status -> {
            if (role != UserRole.ADMIN && userRepository.lockAdmins().equals(List.of(userId))) {
                throw new WorkDomainException("LAST_ADMIN", null, "Esta é a única conta de administrador. Promova outra antes de mudar este papel.");
            }
            User user = unwrapUser(userRepository.findById(userId), userId);
            user.setRole(role);
            return userRepository.save(user);
        });
        // After the commit: the sessions end in a transaction of their own.
        eventPublisher.publishEvent(new UserAccessChangedEvent(userId));
        return saved;
    }

    static User unwrapUser (Optional<User> userOptional, Long id) {
        if (userOptional.isEmpty()) throw new UserNotFoundException(id);
        return userOptional.get();
    }
}
