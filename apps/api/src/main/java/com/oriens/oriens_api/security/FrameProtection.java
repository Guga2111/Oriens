package com.oriens.oriens_api.security;

import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;

/** Anti-framing headers shared by every public filter chain: no origin may embed the API. */
public final class FrameProtection {

    public static final String POLICY = "frame-ancestors 'none'";

    private FrameProtection() {
    }

    public static Customizer<HeadersConfigurer<HttpSecurity>> deny() {
        return headers -> headers
                .frameOptions(HeadersConfigurer.FrameOptionsConfig::deny)
                .contentSecurityPolicy(csp -> csp.policyDirectives(POLICY));
    }
}
