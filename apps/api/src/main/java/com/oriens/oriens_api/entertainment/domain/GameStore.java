package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.Optional;
import java.util.Set;

/** The digital stores a game may link to, in display order, each with the only hosts its pages are accepted on. */
@Schema(name = "EntertainmentGameStore")
public enum GameStore {
    STEAM("store.steampowered.com"),
    EPIC_GAMES("store.epicgames.com", "www.epicgames.com"),
    GOG("www.gog.com", "gog.com"),
    PLAYSTATION("store.playstation.com"),
    XBOX("www.xbox.com", "marketplace.xbox.com"),
    MICROSOFT("www.microsoft.com", "apps.microsoft.com"),
    NINTENDO("www.nintendo.com"),
    APP_STORE("apps.apple.com", "itunes.apple.com"),
    GOOGLE_PLAY("play.google.com"),
    META_QUEST("www.meta.com", "www.oculus.com");

    private final Set<String> hosts;

    GameStore(String... hosts) {
        this.hosts = Set.of(hosts);
    }

    public Set<String> hosts() {
        return hosts;
    }

    /** The store whose host serves this page; empty for any other site. Only names the store: CatalogSanitizer validates the URL. */
    public static Optional<GameStore> of(String url) {
        if (url == null) return Optional.empty();
        try {
            String host = new URI(url).getHost();
            return Arrays.stream(values()).filter(store -> host != null && store.hosts.contains(host)).findFirst();
        } catch (URISyntaxException e) {
            return Optional.empty();
        }
    }
}
