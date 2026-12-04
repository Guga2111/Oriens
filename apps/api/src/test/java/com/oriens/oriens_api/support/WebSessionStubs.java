package com.oriens.oriens_api.support;

import com.oriens.oriens_api.auth.WebSessions;
import com.oriens.oriens_api.repository.UserRepository;
import org.mockito.Mockito;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;

/** What SecurityConfig needs from the session layer, for @WebMvcTest slices without a database. */
@TestConfiguration(proxyBeanMethods = false)
public class WebSessionStubs {
    @Bean
    CookieCsrfTokenRepository csrfTokenRepository() {
        return CookieCsrfTokenRepository.withHttpOnlyFalse();
    }

    @Bean
    WebSessions webSessions() {
        return Mockito.mock(WebSessions.class);
    }

    @Bean
    UserRepository userRepository() {
        return Mockito.mock(UserRepository.class);
    }
}
