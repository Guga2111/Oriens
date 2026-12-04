package com.oriens.oriens_api.security;

import com.oriens.oriens_api.auth.SessionAuthenticationFilter;
import com.oriens.oriens_api.auth.WebSessions;
import com.oriens.oriens_api.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.boot.actuate.autoconfigure.web.server.ConditionalOnManagementPort;
import org.springframework.boot.actuate.autoconfigure.web.server.ManagementPortType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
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

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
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
            UserRepository users) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.spa().csrfTokenRepository(csrfTokens)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
                .authorizeHttpRequests(authz -> {

                        //public routes
                        authz.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll();
                        authz.requestMatchers("/auth/csrf", "/auth/login", "/auth/logout").permitAll();
                        if (registrationEnabled) {
                            authz.requestMatchers(HttpMethod.POST, SecurityConstants.REGISTER_PATH).permitAll();
                        } else {
                            authz.requestMatchers(HttpMethod.POST, SecurityConstants.REGISTER_PATH).denyAll();
                        }
                        authz.requestMatchers("/profile-pictures/**").permitAll() // para conseguir pegar as imagens
                                .requestMatchers("/projects-pictures/**").permitAll()
                                .requestMatchers(HttpMethod.GET, "/task/attachments/content/*/*").permitAll()
                                .requestMatchers(HttpMethod.HEAD, "/task/attachments/content/*/*").permitAll()

                                .requestMatchers(HttpMethod.POST, "/user/init-admin").denyAll()
                                .anyRequest().authenticated();
                })
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, failure) -> {
                            response.setStatus(401);
                            response.setContentType("application/json");
                            String requestId = java.util.UUID.randomUUID().toString();
                            response.setHeader("X-Request-Id", requestId);
                            response.getWriter().write("{\"code\":\"UNAUTHENTICATED\",\"message\":\"Entre novamente para continuar.\",\"fieldErrors\":[],\"requestId\":\"" + requestId + "\"}");
                        })
                        .accessDeniedHandler((request, response, failure) -> {
                            response.setStatus(403);
                            response.setContentType("application/json");
                            String requestId = java.util.UUID.randomUUID().toString();
                            response.setHeader("X-Request-Id", requestId);
                            response.getWriter().write("{\"code\":\"FORBIDDEN\",\"message\":\"Você não tem permissão para esta ação.\",\"fieldErrors\":[],\"requestId\":\"" + requestId + "\"}");
                        }))
                .addFilterAfter(new SessionAuthenticationFilter(users, sessions), CsrfFilter.class)
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
                .headers(FrameProtection.deny())
                .build();
    }
}
