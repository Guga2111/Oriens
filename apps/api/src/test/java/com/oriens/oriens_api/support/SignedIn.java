package com.oriens.oriens_api.support;

import com.oriens.oriens_api.entity.User;
import jakarta.servlet.http.Cookie;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;

/**
 * MockMvc requests of a signed-in SPA: the principal SessionAuthenticationFilter builds from the session cookie
 * (e-mail and ROLE_ from the account) plus the CSRF double submit. SessionAuthPostgresTest covers the real cookie.
 * The test principal reaches every filter chain, so protocol routes (/mcp, /oauth2) are tested without it.
 */
public final class SignedIn {
    private SignedIn() {}

    public static RequestPostProcessor as(User user) {
        return as(user.getEmail(), user.getRole().name());
    }

    public static RequestPostProcessor as(String email, String role) {
        RequestPostProcessor principal = authentication(UsernamePasswordAuthenticationToken.authenticated(
            email, null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        RequestPostProcessor token = csrf();
        return request -> token.postProcessRequest(principal.postProcessRequest(request));
    }

    /**
     * The XSRF cookie echoed in X-XSRF-TOKEN, checked by the application's own CookieCsrfTokenRepository. Unlike
     * spring-security-test's csrf(), it does not swap that repository for an HttpSession one.
     */
    public static RequestPostProcessor csrf() {
        return request -> {
            String value = UUID.randomUUID().toString();
            List<Cookie> cookies = new ArrayList<>(request.getCookies() == null ? List.of() : List.of(request.getCookies()));
            Stream.of("XSRF-TOKEN", "__Host-XSRF-TOKEN").forEach(name -> cookies.add(new Cookie(name, value)));
            request.setCookies(cookies.toArray(Cookie[]::new));
            request.addHeader("X-XSRF-TOKEN", value);
            return request;
        };
    }
}
