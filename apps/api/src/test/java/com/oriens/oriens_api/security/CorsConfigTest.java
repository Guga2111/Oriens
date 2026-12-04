package com.oriens.oriens_api.security;

import com.oriens.oriens_api.CorsConfig;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import static org.assertj.core.api.Assertions.assertThat;

/** Oriens #196 (PR2): CORS origins are profile-scoped, plain HTTP prod is removed, and headers are explicit. */
class CorsConfigTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withUserConfiguration(CorsConfig.class);

    @Test
    void nonProdDefaultsAllowLocalhostAndHttpsProdWithoutPlainHttpOrWildcardHeaders() {
        context.run(c -> {
            assertThat(c).hasNotFailed();
            CorsConfiguration cors = c.getBean(UrlBasedCorsConfigurationSource.class)
                .getCorsConfigurations().get("/**");
            assertThat(cors.getAllowedOrigins())
                .containsExactly("http://localhost:5173", "https://oriens.luisgosampaio.com")
                .doesNotContain("http://oriens.luisgosampaio.com", "*");
            assertThat(cors.getAllowedHeaders())
                .contains("Content-Type", "Accept", "X-XSRF-TOKEN", "If-Match", "Idempotency-Key", "X-Project-Version", "Authorization")
                .doesNotContain("*");
            // PR5: no JWT is returned in a header any more, so the browser has no reason to read Authorization.
            assertThat(cors.getExposedHeaders()).containsExactly("ETag", "X-Request-Id");
            assertThat(cors.getAllowCredentials()).isTrue();
        });
    }

    @Test
    void prodProfileAllowsOnlyHttpsProdOriginWithoutLocalhostPlainHttpOrWildcardHeaders() {
        context.withPropertyValues("spring.profiles.active=prod")
            .run(c -> {
                assertThat(c).hasNotFailed();
                CorsConfiguration cors = c.getBean(UrlBasedCorsConfigurationSource.class)
                    .getCorsConfigurations().get("/**");
                assertThat(cors.getAllowedOrigins())
                    .containsExactly("https://oriens.luisgosampaio.com")
                    .doesNotContain("http://oriens.luisgosampaio.com", "http://localhost:5173", "*");
                assertThat(cors.getAllowedHeaders()).doesNotContain("*");
                assertThat(cors.getAllowCredentials()).isTrue();
            });
    }

    @Test
    void wildcardOriginWithCredentialsFailsClosedAtStartup() {
        context.withPropertyValues("oriens.cors.allowed-origins=*")
            .run(c -> assertThat(c).hasFailed());
    }
}
