package com.oriens.oriens_api.security;

import com.oriens.oriens_api.auth.SessionAuthenticationFilter;
import com.oriens.oriens_api.auth.WebSessions;
import com.oriens.oriens_api.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.boot.actuate.autoconfigure.web.server.ConditionalOnManagementPort;
import org.springframework.boot.actuate.autoconfigure.web.server.ManagementPortType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.session.NullAuthenticatedSessionStrategy;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import static com.oriens.oriens_api.security.ApiPrefix.V1;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@Import(ApiPrefix.class) // the rules below name the prefixed paths
public class SecurityConfig {

    /**
     * Management port only (never published nor proxied): Prometheus scrapes without a user token, so only
     * health and the scrape endpoint are open there and anything else exposed later stays denied. Absent
     * when management shares the public port, so metrics then fall to the session chain instead of going public.
     */
    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    @ConditionalOnManagementPort(ManagementPortType.DIFFERENT)
    public SecurityFilterChain actuatorFilterChain(HttpSecurity http) throws Exception {
        return http
                .securityMatcher(EndpointRequest.toAnyEndpoint())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authz -> authz
                        .requestMatchers(EndpointRequest.to("health", "prometheus")).permitAll()
                        .anyRequest().denyAll())
                .build();
    }

    /**
     * ADR 018: the SPA authenticates only by the session cookie, so every mutation needs X-XSRF-TOKEN, login,
     * logout and sign-up included. POST /auth/login rotates the session id and the CSRF token itself; Spring
     * Security's own strategies would rotate both on every request the session filter authenticates, racing the
     * SPA's parallel calls.
     */
    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            @Value("${oriens.auth.registration-enabled:true}") boolean registrationEnabled,
            CookieCsrfTokenRepository csrfTokens,
            WebSessions sessions,
            UserRepository users,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver problems) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.spa().csrfTokenRepository(csrfTokens)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
                .authorizeHttpRequests(authz -> {

                        //public routes
                        authz.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll();
                        authz.requestMatchers(V1 + "/auth/csrf", V1 + "/auth/login", V1 + "/auth/logout").permitAll();
                        if (registrationEnabled) {
                            authz.requestMatchers(HttpMethod.POST, SecurityConstants.REGISTER_PATH).permitAll();
                        } else {
                            authz.requestMatchers(HttpMethod.POST, SecurityConstants.REGISTER_PATH).denyAll();
                        }
                        authz.requestMatchers("/profile-pictures/**").permitAll() // para conseguir pegar as imagens
                                .requestMatchers("/projects-pictures/**").permitAll()
                                // Private files behind a signed link.
                                .requestMatchers(HttpMethod.GET, V1 + "/task/attachments/content/*/*",
                                        V1 + "/health/exercises/custom/photos/content/*", V1 + "/health/meals/photos/content/*").permitAll()
                                .requestMatchers(HttpMethod.HEAD, V1 + "/task/attachments/content/*/*",
                                        V1 + "/health/exercises/custom/photos/content/*", V1 + "/health/meals/photos/content/*").permitAll()

                                .requestMatchers(HttpMethod.POST, V1 + "/user/init-admin").denyAll()
                                .anyRequest().authenticated();
                })
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, failure) -> refuse(problems, 401, request, response, failure))
                        .accessDeniedHandler((request, response, failure) -> refuse(problems, 403, request, response, failure)))
                .addFilterAfter(new SessionAuthenticationFilter(users, sessions), CsrfFilter.class)
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
                .headers(FrameProtection.deny())
                .build();
    }

    /** WorkExceptionHandler writes the body. The status is set first so a failure to write it never answers 200. */
    private static void refuse(HandlerExceptionResolver problems, int status, HttpServletRequest request,
                               HttpServletResponse response, Exception failure) {
        response.setStatus(status);
        problems.resolveException(request, response, null, failure);
    }
}
