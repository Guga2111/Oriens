package com.oriens.oriens_api.auth;

import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;
import org.springframework.session.web.http.CookieHttpSessionIdResolver;
import org.springframework.session.web.http.DefaultCookieSerializer;
import org.springframework.session.web.http.SessionRepositoryFilter;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;

/**
 * ADR 018: web session in PostgreSQL (Spring Session JDBC, tables from Flyway V18) behind
 * oriens.auth.session-enabled. Off, nothing here exists and the API keeps the stateless JWT login.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "oriens.auth.session-enabled", havingValue = "true")
public class SessionConfiguration {
    static final Duration IDLE = Duration.ofHours(16);
    static final Duration ABSOLUTE = Duration.ofDays(7);

    @Bean
    JdbcIndexedSessionRepository webSessionRepository(JdbcTemplate db, PlatformTransactionManager transactions) {
        TransactionTemplate own = new TransactionTemplate(transactions);
        own.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        JdbcIndexedSessionRepository repository = new JdbcIndexedSessionRepository(db, own);
        repository.setDefaultMaxInactiveInterval(IDLE);
        repository.setConversionService(SessionAttributeCodec.conversionService());
        // WebSessions.cleanUp runs under ShedLock instead of the repository's own per-instance scheduler.
        repository.setCleanupCron(Scheduled.CRON_DISABLED);
        return repository;
    }

    /** __Host- names need Secure, Path=/ and no Domain; production always gets them (Iorweth B1, I2). */
    static boolean secureCookies(Environment environment) {
        return environment.matchesProfiles("prod");
    }

    @Bean
    DefaultCookieSerializer webSessionCookie(Environment environment) {
        boolean secure = secureCookies(environment);
        DefaultCookieSerializer cookie = new DefaultCookieSerializer();
        cookie.setCookieName(secure ? "__Host-ORIENS_SESSION" : "ORIENS_SESSION");
        cookie.setUseSecureCookie(secure);
        cookie.setUseHttpOnlyCookie(true);
        cookie.setSameSite("Lax");
        cookie.setCookiePath("/");
        return cookie;
    }

    @Bean
    CookieCsrfTokenRepository csrfTokenRepository(Environment environment) {
        boolean secure = secureCookies(environment);
        CookieCsrfTokenRepository tokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        tokens.setCookieName(secure ? "__Host-XSRF-TOKEN" : "XSRF-TOKEN");
        tokens.setCookiePath("/");
        tokens.setCookieCustomizer(cookie -> cookie.secure(secure).sameSite("Lax"));
        return tokens;
    }

    /**
     * Before Spring Security, like Spring Boot would register it, but the OAuth and MCP protocol paths never load,
     * touch or create a web session: they authenticate by their own tokens (ADR 004, Iorweth I2).
     */
    @Bean
    FilterRegistrationBean<Filter> webSessionFilter(JdbcIndexedSessionRepository repository, DefaultCookieSerializer cookie) {
        CookieHttpSessionIdResolver ids = new CookieHttpSessionIdResolver();
        ids.setCookieSerializer(cookie);
        SessionRepositoryFilter<?> sessions = new SessionRepositoryFilter<>(repository);
        sessions.setHttpSessionIdResolver(ids);
        Filter skippingProtocols = (request, response, chain) -> {
            if (protocolPath((HttpServletRequest) request)) chain.doFilter(request, response);
            else sessions.doFilter(request, response, chain);
        };
        FilterRegistrationBean<Filter> registration = new FilterRegistrationBean<>(skippingProtocols);
        registration.setName("webSessionFilter");
        registration.setOrder(SessionRepositoryFilter.DEFAULT_ORDER);
        return registration;
    }

    static boolean protocolPath(HttpServletRequest request) {
        String path = request.getServletPath() + (request.getPathInfo() == null ? "" : request.getPathInfo());
        return path.startsWith("/oauth2/") || path.equals("/mcp") || path.startsWith("/mcp/") || path.startsWith("/.well-known/");
    }

    @Bean
    WebSessions webSessions(JdbcIndexedSessionRepository repository, DefaultCookieSerializer cookie, JdbcTemplate db, java.time.Clock clock) {
        return new WebSessions(repository, cookie, db, clock);
    }

    @Bean
    LoginThrottle loginThrottle(JdbcTemplate db, PlatformTransactionManager transactions, Environment environment) {
        return new LoginThrottle(db, transactions,
            environment.getProperty("oriens.auth.login-limit-per-ip", Integer.class, 20),
            environment.getProperty("oriens.auth.login-limit-per-email", Integer.class, 10));
    }
}
