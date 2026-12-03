package com.oriens.oriens_api.auth;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Authenticates the web chain from the session cookie. The principal keeps the e-mail, as the JWT subject did, and
 * the role comes from the database on every request. A request with an Authorization header is left to the legacy
 * JWT filter: the session is never read there, so a cookie only authenticates requests that passed the CSRF check.
 * Not a bean, so Spring Boot does not also register it as a servlet filter for every path.
 */
public class SessionAuthenticationFilter extends OncePerRequestFilter {
    private final UserRepository users;
    private final WebSessions sessions;

    public SessionAuthenticationFilter(UserRepository users, WebSessions sessions) {
        this.users = users;
        this.sessions = sessions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        HttpSession session = request.getHeader("Authorization") == null ? request.getSession(false) : null;
        if (session != null) authenticate(session);
        chain.doFilter(request, response);
    }

    private void authenticate(HttpSession session) {
        User user = principal(session) instanceof SessionPrincipal principal && !sessions.pastAbsoluteLimit(session)
            ? users.findById(principal.userId()).filter(found -> found.getEmail().equals(principal.email())).orElse(null)
            : null;
        if (user == null) {
            session.invalidate();
            return;
        }
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
            user.getEmail(), null, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole()))));
    }

    /** An attribute the allowlist cannot read ends the session instead of failing the request. */
    private static Object principal(HttpSession session) {
        try {
            return session.getAttribute(SessionPrincipal.ATTRIBUTE);
        } catch (RuntimeException unreadable) {
            return null;
        }
    }
}
