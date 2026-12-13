package com.oriens.oriens_api.entertainment.adapter.tmdb;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import com.oriens.oriens_api.entertainment.application.CatalogRenewal;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;

/**
 * The TMDB adapter and its weekly renewal exist only when {@code TMDB_API_READ_TOKEN} is set; without it the types
 * that name {@code tmdb} are unavailable and the API still starts. The token only travels in the Authorization header
 * to the fixed base URL: it is never part of a URL, a message or a log line.
 */
@Configuration(proxyBeanMethods = false)
@Conditional(TmdbConfiguration.TokenSet.class)
class TmdbConfiguration {
    static final String TOKEN = "TMDB_API_READ_TOKEN";
    static final String BASE_URL = "https://api.themoviedb.org/3";
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    static final Duration READ_TIMEOUT = Duration.ofSeconds(3);

    @Bean
    TmdbCatalogProvider tmdbCatalogProvider(Environment environment, AnimeSlices animeSlices, Clock clock) {
        return new TmdbCatalogProvider(client(environment.getRequiredProperty(TOKEN)).build(), animeSlices, clock);
    }

    @Bean
    TmdbSnapshotRenewal tmdbSnapshotRenewal(CatalogRenewal renewal, ScheduledJobMetrics metrics, Clock clock) {
        return new TmdbSnapshotRenewal(renewal, metrics, clock);
    }

    /** Connect timeout 2 s, read timeout 3 s, no redirects, Bearer authentication. */
    static RestClient.Builder client(String token) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT)
            .followRedirects(HttpClient.Redirect.NEVER).build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder().baseUrl(BASE_URL).requestFactory(requests)
            .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + token.strip())
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
    }

    static final class TokenSet implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            return StringUtils.hasText(context.getEnvironment().getProperty(TOKEN));
        }
    }
}
