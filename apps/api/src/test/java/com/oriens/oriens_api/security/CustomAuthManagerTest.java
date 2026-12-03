package com.oriens.oriens_api.security;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.security.manager.CustomAuthManager;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Iorweth B2 / D46: an unknown e-mail costs one BCrypt comparison too, and every failure reads the same. */
class CustomAuthManagerTest {
    private final BCryptPasswordEncoder encoder = spy(new BCryptPasswordEncoder(4));
    private final UserRepository users = mock(UserRepository.class);
    private final CustomAuthManager manager = new CustomAuthManager(users, encoder);

    @Test
    void unknownEmailRunsBcryptAgainstADummyHashOfTheSameCost() {
        when(users.findByEmail("ghost@example.invalid")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> manager.check("ghost@example.invalid", "synthetic-password"))
            .isInstanceOf(BadCredentialsException.class).hasMessage("Invalid e-mail or password");

        var hash = ArgumentCaptor.forClass(String.class);
        verify(encoder).matches(eq("synthetic-password"), hash.capture());
        assertThat(hash.getValue()).startsWith("$2a$04$");
    }

    @Test
    void wrongPasswordFailsWithTheSameMessage() {
        when(users.findByEmail("owner@example.invalid")).thenReturn(Optional.of(user("right-password")));

        assertThatThrownBy(() -> manager.check("owner@example.invalid", "wrong-password"))
            .isInstanceOf(BadCredentialsException.class).hasMessage("Invalid e-mail or password");
        verify(encoder, times(1)).matches(anyString(), anyString());
    }

    @Test
    void passwordLongerThanBcryptReadsIsRefusedWithoutAnError() {
        when(users.findByEmail("owner@example.invalid")).thenReturn(Optional.of(user("right-password")));

        assertThatThrownBy(() -> manager.check("owner@example.invalid", "x".repeat(73)))
            .isInstanceOf(BadCredentialsException.class).hasMessage("Invalid e-mail or password");
        verify(encoder, times(1)).matches(anyString(), anyString());
    }

    @Test
    void rightPasswordReturnsTheAccount() {
        User owner = user("right-password");
        when(users.findByEmail("owner@example.invalid")).thenReturn(Optional.of(owner));

        assertThat(manager.check("owner@example.invalid", "right-password")).isSameAs(owner);
    }

    private User user(String password) {
        User user = new User();
        user.setEmail("owner@example.invalid");
        user.setPassword(new BCryptPasswordEncoder(4).encode(password));
        return user;
    }
}
