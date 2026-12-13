package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.adapter.igdb.IgdbJson.Grant;
import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * The Twitch app access token (client credentials) for IGDB. It lives only in memory, is reused by every call and is
 * renewed 10 minutes before it expires (half its lifetime for a short-lived one), or after IGDB rejected it. The
 * client secret only travels in the form body of the token request: never in a URL, a message or a log line.
 */
final class IgdbToken {
    static final Duration RENEW_BEFORE = Duration.ofMinutes(10);

    private final RestClient twitch;
    private final String clientId;
    private final String clientSecret;
    private final Clock clock;
    private String value;
    private Instant renewAt;

    IgdbToken(RestClient twitch, String clientId, String clientSecret, Clock clock) {
        this.twitch = twitch;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.clock = clock;
    }

    synchronized String current() {
        if (value == null || !clock.instant().isBefore(renewAt)) renew();
        return value;
    }

    /** IGDB answered 401 with {@code rejected}: the next call asks Twitch for a new token. */
    synchronized void discard(String rejected) {
        if (rejected.equals(value)) value = null;
    }

    private void renew() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("grant_type", "client_credentials");
        String body;
        try {
            body = twitch.post().uri("/token").contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form)
                .exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status < 200 || status > 299) throw new CatalogSourceException("Twitch token status " + status);
                    return response.bodyTo(String.class);
                });
        } catch (CatalogSourceException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new CatalogSourceException("Twitch token request failed: " + e.getClass().getSimpleName());
        }
        Grant grant = body == null ? null : IgdbCatalogProvider.read(body, Grant.class);
        if (grant == null || grant.accessToken() == null || grant.accessToken().isBlank()
            || grant.expiresIn() == null || grant.expiresIn() <= 0)
            throw new CatalogSourceException("Twitch token response incomplete");
        Duration lifetime = Duration.ofSeconds(grant.expiresIn());
        Duration margin = lifetime.dividedBy(2).compareTo(RENEW_BEFORE) < 0 ? lifetime.dividedBy(2) : RENEW_BEFORE;
        value = grant.accessToken();
        renewAt = clock.instant().plus(lifetime).minus(margin);
    }
}
