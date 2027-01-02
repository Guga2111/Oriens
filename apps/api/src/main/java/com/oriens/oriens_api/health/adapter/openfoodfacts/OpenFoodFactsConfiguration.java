package com.oriens.oriens_api.health.adapter.openfoodfacts;

import com.github.benmanes.caffeine.cache.Ticker;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/** The client of Open Food Facts: one fixed address, no redirects and short time limits. The property turns it off. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "oriens.health.open-food-facts.enabled", matchIfMissing = true)
class OpenFoodFactsConfiguration {
    static final String BASE_URL = "https://search.openfoodfacts.org";
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(1);
    static final Duration READ_TIMEOUT = Duration.ofSeconds(4);

    /** The source asks who is calling. The contact is only what the operator sets, and empty by default. */
    @Bean
    OpenFoodFactsBrProvider openFoodFactsBrProvider(@Value("${OPEN_FOOD_FACTS_CONTACT:}") String contact) {
        return new OpenFoodFactsBrProvider(client(contact).build(), new OpenFoodFactsLimit(Ticker.systemTicker()));
    }

    static RestClient.Builder client(String contact) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT).followRedirects(HttpClient.Redirect.NEVER).build();
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder().baseUrl(BASE_URL).requestFactory(requests)
            .defaultHeader(HttpHeaders.USER_AGENT, contact.isBlank() ? "Oriens/1.0" : "Oriens/1.0 (" + contact.strip() + ")")
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
    }
}
