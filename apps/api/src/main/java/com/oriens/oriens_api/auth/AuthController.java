package com.oriens.oriens_api.auth;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserView;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.security.WorkOwner;
import com.oriens.oriens_api.security.manager.CustomAuthManager;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.util.Locale;

/**
 * Cookie login of the SPA (ADR 018). Every response is no-store. Mutations need the X-XSRF-TOKEN header,
 * login included, so another site can neither act in the user's session nor log the browser into another account.
 */
@RestController
@RequestMapping("/auth")
@ConditionalOnProperty(name = "oriens.auth.session-enabled", havingValue = "true")
public class AuthController {
    public record LoginRequest(@NotBlank @Size(max = 320) String email, @NotBlank @Size(max = 1024) String password) {}
    public record CsrfView(boolean registrationEnabled) {}

    private final CustomAuthManager credentials;
    private final LoginThrottle throttle;
    private final WebSessions sessions;
    private final CookieCsrfTokenRepository csrfTokens;
    private final UserRepository users;
    private final WorkOwner owner;
    private final Clock clock;
    private final boolean registrationEnabled;

    public AuthController(CustomAuthManager credentials, LoginThrottle throttle, WebSessions sessions,
                          CookieCsrfTokenRepository csrfTokens, UserRepository users, WorkOwner owner, Clock clock,
                          @Value("${oriens.auth.registration-enabled:true}") boolean registrationEnabled) {
        this.credentials = credentials;
        this.throttle = throttle;
        this.sessions = sessions;
        this.csrfTokens = csrfTokens;
        this.users = users;
        this.owner = owner;
        this.clock = clock;
        this.registrationEnabled = registrationEnabled;
    }

    /** Sets the CSRF cookie the SPA echoes in X-XSRF-TOKEN, and tells it whether to offer sign-up. */
    @GetMapping("/csrf")
    public CsrfView csrf(@Parameter(hidden = true) CsrfToken token, HttpServletResponse response) {
        token.getToken();
        noStore(response);
        return new CsrfView(registrationEnabled);
    }

    @PostMapping("/login")
    public UserView login(@Valid @RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        noStore(response);
        String email = body.email().trim().toLowerCase(Locale.ROOT);
        if (!throttle.allow(request.getRemoteAddr(), email)) {
            response.setHeader("Retry-After", Long.toString(LoginThrottle.retryAfterSeconds()));
            throw new WorkDomainException("RATE_LIMITED", null, "Muitas tentativas. Aguarde um minuto e tente de novo.");
        }
        User user;
        try {
            user = credentials.check(email, body.password());
        } catch (AuthenticationException invalid) {
            throw new WorkDomainException("UNAUTHENTICATED", null, "E-mail ou senha inválidos.");
        }
        // A session from before the login never carries over: a new id and new attributes (session fixation).
        HttpSession previous = request.getSession(false);
        if (previous != null) previous.invalidate();
        HttpSession session = request.getSession(true);
        session.setAttribute(SessionPrincipal.ATTRIBUTE, new SessionPrincipal(user.getId(), user.getEmail(), clock.instant()));
        session.setAttribute(FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, WebSessions.principalName(user.getId()));
        rotateCsrf(request, response);
        return UserView.of(user);
    }

    @GetMapping("/me")
    public UserView me(Authentication authentication, HttpServletResponse response) {
        noStore(response);
        return UserView.of(users.findById(owner.id(authentication)).orElseThrow());
    }

    /** Ends every session of the user, expires the session cookie with its exact attributes and issues a new CSRF token. */
    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        noStore(response);
        if (authentication != null && authentication.isAuthenticated() && !"anonymousUser".equals(authentication.getPrincipal())) {
            sessions.revokeAll(owner.id(authentication));
        }
        sessions.endCurrent(request, response);
        rotateCsrf(request, response);
    }

    /** Replaces the CSRF cookie with a new token, so a token seen before the change of identity stops working. */
    private void rotateCsrf(HttpServletRequest request, HttpServletResponse response) {
        csrfTokens.saveToken(csrfTokens.generateToken(request), request, response);
    }

    private static void noStore(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
    }
}
