package com.oriens.oriens_api.security.manager;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Password check shared by POST /auth/login and the legacy POST /authenticate (ADR 018, D46).
 * An unknown e-mail still runs one BCrypt comparison, against a hash made with the same encoder and cost,
 * and every failure carries the same message, so neither timing nor wording reveals which e-mails exist.
 */
@Component
public class CustomAuthManager implements AuthenticationManager {
    static final String INVALID = "Invalid e-mail or password";
    /** BCrypt reads at most 72 bytes; the encoder rejects longer input instead of comparing it. */
    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository users;
    private final BCryptPasswordEncoder encoder;
    private final String dummyHash;

    public CustomAuthManager(UserRepository users, BCryptPasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
        this.dummyHash = encoder.encode(UUID.randomUUID().toString());
    }

    @Override
    public Authentication authenticate(Authentication authentication) throws AuthenticationException {
        User user = check(authentication.getName(), String.valueOf(authentication.getCredentials()));
        return UsernamePasswordAuthenticationToken.authenticated(user.getEmail(), null, java.util.List.of());
    }

    /** Returns the account whose password matches, or throws the generic BadCredentialsException. */
    public User check(String email, String password) {
        User user = users.findByEmail(email).orElse(null);
        boolean comparable = password.getBytes(StandardCharsets.UTF_8).length <= BCRYPT_MAX_BYTES;
        String hash = user == null ? dummyHash : user.getPassword();
        boolean matches = encoder.matches(comparable ? password : "", hash);
        if (user == null || !comparable || !matches) throw new BadCredentialsException(INVALID);
        return user;
    }
}
