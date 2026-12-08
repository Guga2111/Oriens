package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Map;

/** {@code oriens.entertainment.providers.<type>=<adapter id>}; a type without an entry has no source. */
@ConfigurationProperties("oriens.entertainment")
public record EntertainmentProperties(Map<MediaType, String> providers) {
    public EntertainmentProperties {
        providers = providers == null ? Map.of() : Map.copyOf(providers);
    }
}
