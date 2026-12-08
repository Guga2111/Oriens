package com.oriens.oriens_api.entertainment.adapter.igdb;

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
 * The IGDB adapter exists only when both {@code IGDB_CLIENT_ID} and {@code IGDB_CLIENT_SECRET} (a confidential Twitch
 * app) are set; without them games are unavailable and the API still starts. The client id travels in the
 * {@code Client-ID} header, the secret only to Twitch's token endpoint and the token only in the Authorization header.
 */
@Configuration(proxyBeanMethods = false)
@Conditional(IgdbConfiguration.CredentialsSet.class)
class IgdbConfiguration {
    static final String CLIENT_ID = "IGDB_CLIENT_ID";
    static final String CLIENT_SECRET = "IGDB_CLIENT_SECRET";
    static final String API_URL = "https://api.igdb.com/v4";
    static final String TOKEN_URL = "https://id.twitch.tv/oauth2";
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    static final Duration READ_TIMEOUT = Duration.ofSeconds(3);

    @Bean
    IgdbCatalogProvider igdbCatalogProvider(Environment environment, Clock clock) {
        String clientId = environment.getRequiredProperty(CLIENT_ID).strip();
        IgdbToken token = new IgdbToken(client(TOKEN_URL).build(), clientId,
            environment.getRequiredProperty(CLIENT_SECRET).strip(), clock);
        return new IgdbCatalogProvider(api(clientId).build(), token, new IgdbRateLimit());
    }

    static RestClient.Builder api(String clientId) {
        return client(API_URL).defaultHeader("Client-ID", clientId);
    }

    /** Connect timeout 2 s, read timeout 3 s, no redirects, JSON answers. */
    static RestClient.Builder client(String baseUrl) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT)
            .followRedirects(HttpClient.Redirect.NEVER).build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder().baseUrl(baseUrl).requestFactory(requests)
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
    }

    static final class CredentialsSet implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            return StringUtils.hasText(context.getEnvironment().getProperty(CLIENT_ID))
                && StringUtils.hasText(context.getEnvironment().getProperty(CLIENT_SECRET));
        }
    }
}
