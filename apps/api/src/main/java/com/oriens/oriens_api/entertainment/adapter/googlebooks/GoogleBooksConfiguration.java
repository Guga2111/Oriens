package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * The Google Books adapter exists only when {@code GOOGLE_BOOKS_API_KEY} is set; without it books are unavailable and
 * the API still starts. The key travels in the {@code X-Goog-Api-Key} header to the fixed base URL, never in the
 * query string, so no URL, message or log line can carry it.
 */
@Configuration(proxyBeanMethods = false)
@Conditional(GoogleBooksConfiguration.KeySet.class)
class GoogleBooksConfiguration {
    static final String KEY = "GOOGLE_BOOKS_API_KEY";
    static final String KEY_HEADER = "X-Goog-Api-Key";
    static final String BASE_URL = "https://www.googleapis.com/books/v1";
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    static final Duration READ_TIMEOUT = Duration.ofSeconds(3);

    @Bean
    GoogleBooksCatalogProvider googleBooksCatalogProvider(Environment environment) {
        return new GoogleBooksCatalogProvider(client(environment.getRequiredProperty(KEY)).build());
    }

    /** Connect timeout 2 s, read timeout 3 s, no redirects, the key in its header. */
    static RestClient.Builder client(String key) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT)
            .followRedirects(HttpClient.Redirect.NEVER).build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder().baseUrl(BASE_URL).requestFactory(requests)
            .defaultHeader(KEY_HEADER, key.strip())
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
    }

    static final class KeySet implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            return StringUtils.hasText(context.getEnvironment().getProperty(KEY));
        }
    }
}
