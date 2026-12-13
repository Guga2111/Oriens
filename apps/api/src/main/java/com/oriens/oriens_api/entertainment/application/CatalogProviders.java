package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Picks the adapter of each media type from {@code oriens.entertainment.providers}. A type whose property is missing,
 * or names an adapter that is not a bean (its credentials are not set), is unavailable: the API still starts.
 */
@Component
@EnableConfigurationProperties(EntertainmentProperties.class)
public class CatalogProviders {
    private static final Logger log = LoggerFactory.getLogger(CatalogProviders.class);
    private final Map<MediaType, CatalogProvider> byType = new EnumMap<>(MediaType.class);

    public CatalogProviders(EntertainmentProperties properties, List<CatalogProvider> adapters) {
        Map<String, CatalogProvider> byId = adapters.stream().collect(Collectors.toMap(CatalogProvider::id, Function.identity(),
            (a, b) -> { throw new IllegalStateException("Duplicate catalog adapter id: " + a.id()); }));
        properties.providers().forEach((type, id) -> {
            CatalogProvider adapter = byId.get(id);
            if (adapter != null) byType.put(type, adapter);
        });
        EnumSet<MediaType> unavailable = EnumSet.allOf(MediaType.class);
        unavailable.removeAll(byType.keySet());
        if (!unavailable.isEmpty()) log.warn("Entertainment catalog types without a configured source: {}", unavailable);
    }

    public Optional<CatalogProvider> forType(MediaType type) {
        return Optional.ofNullable(byType.get(type));
    }
}
