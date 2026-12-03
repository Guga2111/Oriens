package com.oriens.oriens_api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;

@Configuration
public class CorsConfig {
    private static final String PROD_ORIGIN = "https://oriens.luisgosampaio.com";
    private static final String DEV_ORIGIN = "http://localhost:5173";
    static final List<String> ALLOWED_HEADERS = List.of(
        "Content-Type",
        "Accept",
        "X-XSRF-TOKEN",
        "If-Match",
        "Idempotency-Key",
        "X-Project-Version",
        "Authorization"
    );

    private final Environment environment;

    public CorsConfig(Environment environment) {
        this.environment = environment;
    }

    @Bean
    public UrlBasedCorsConfigurationSource corsConfigurationSource() {
        boolean prod = environment.acceptsProfiles(Profiles.of("prod"));
        String configured = environment.getProperty("oriens.cors.allowed-origins");
        List<String> baseOrigins = (configured == null || configured.isBlank())
            ? (prod ? List.of(PROD_ORIGIN) : List.of(DEV_ORIGIN, PROD_ORIGIN))
            : Arrays.stream(configured.split(",")).toList();
        var origins = new LinkedHashSet<String>();
        for (String origin : baseOrigins) {
            String normalized = normalizeOrigin(origin);
            if (!normalized.isEmpty()) {
                origins.add(normalized);
            }
        }
        boolean mcpEnabled = environment.getProperty("oriens.mcp.enabled", Boolean.class, false);
        String mcpFrontend = environment.getProperty("oriens.mcp.frontend", "");
        if (mcpEnabled && !mcpFrontend.isBlank()) {
            origins.add(normalizeOrigin(mcpFrontend));
        }
        if (origins.contains("*")) {
            throw new IllegalArgumentException("oriens.cors.allowed-origins must not contain '*' when allowCredentials is enabled");
        }
        var configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(new ArrayList<>(origins));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(ALLOWED_HEADERS);
        configuration.setExposedHeaders(List.of("Authorization", "ETag", "X-Request-Id"));
        configuration.setAllowCredentials(true);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    private static String normalizeOrigin(String origin) {
        return origin == null ? "" : origin.trim().replaceAll("/+$", "");
    }
}
