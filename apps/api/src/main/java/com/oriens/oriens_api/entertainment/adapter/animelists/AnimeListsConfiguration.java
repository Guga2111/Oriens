package com.oriens.oriens_api.entertainment.adapter.animelists;

import com.oriens.oriens_api.controller.scheduler.ScheduledJobMetrics;
import com.oriens.oriens_api.entertainment.application.AnimeSliceSource;
import com.oriens.oriens_api.entertainment.application.AnimeSlices;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.annotation.*;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * The anime-lists slices cut TMDB series, so the source and its weekly job exist only when {@code TMDB_API_READ_TOKEN}
 * is set. The list is public: no credential is sent. At startup an empty slice table is loaded in the background,
 * so the API does not wait for the download to become ready.
 */
@Configuration(proxyBeanMethods = false)
@Conditional(AnimeListsConfiguration.TmdbTokenSet.class)
class AnimeListsConfiguration {
    static final String BASE_URL = "https://raw.githubusercontent.com";
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    /** The whole 6 MB body must arrive within it: Spring's JDK client times the body too, not only the headers. */
    static final Duration READ_TIMEOUT = Duration.ofSeconds(30);

    @Bean
    AnimeListsSliceSource animeListsSliceSource() {
        return new AnimeListsSliceSource(client().build());
    }

    @Bean
    AnimeListsSync animeListsSync(AnimeSliceSource source, AnimeSlices slices, ScheduledJobMetrics metrics) {
        return new AnimeListsSync(source, slices, metrics);
    }

    @Bean
    ApplicationListener<ApplicationReadyEvent> animeListsBootstrap(AnimeListsSync sync) {
        return event -> Thread.ofVirtual().name("anime-lists-bootstrap").start(sync::syncIfEmpty);
    }

    /** Connect timeout 2 s, read timeout 30 s, no redirects. */
    static RestClient.Builder client() {
        HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT)
            .followRedirects(HttpClient.Redirect.NEVER).build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder().baseUrl(BASE_URL).requestFactory(requests)
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE, MediaType.TEXT_PLAIN_VALUE);
    }

    static final class TmdbTokenSet implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            return StringUtils.hasText(context.getEnvironment().getProperty("TMDB_API_READ_TOKEN"));
        }
    }
}
