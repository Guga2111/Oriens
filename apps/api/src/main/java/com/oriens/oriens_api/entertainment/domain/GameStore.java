package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The digital stores a game may link to, in display order, each with the only pages accepted as its own. A host that
 * also serves other pages, such as a game's official site, counts only on its product paths: a missing store is
 * better than a wrong one.
 */
@Schema(name = "EntertainmentGameStore")
public enum GameStore {
    STEAM(Map.of("store.steampowered.com", Paths.ANY)),
    EPIC_GAMES(Map.of("store.epicgames.com", Paths.ANY,
        "www.epicgames.com", "/store" + Paths.LOCALE + "/(p|product)/" + Paths.SLUG + "(/home)?")),
    GOG(Map.of("www.gog.com", Paths.GOG_GAME, "gog.com", Paths.GOG_GAME)),
    PLAYSTATION(Map.of("store.playstation.com", Paths.ANY)),
    XBOX(Map.of("www.xbox.com", Paths.LOCALE + "/games/store/" + Paths.SLUG + "/" + Paths.MICROSOFT_ID)),
    MICROSOFT(Map.of("apps.microsoft.com", Paths.ANY,
        "www.microsoft.com", Paths.LOCALE + "/((store/)?p/" + Paths.SLUG + "|store/(apps|productid))/" + Paths.MICROSOFT_ID)),
    NINTENDO(Map.of("www.nintendo.com", Paths.LOCALE + "/store/products/" + Paths.SLUG)),
    APP_STORE(Map.of("apps.apple.com", Paths.ANY, "itunes.apple.com", Paths.ANY)),
    GOOGLE_PLAY(Map.of("play.google.com", "/store/apps/details")),
    META_QUEST(Map.of("www.meta.com", Paths.LOCALE + "/experiences/((?!(section|view|rift|go)/)" + Paths.SLUG + "/)?\\d+",
        "www.oculus.com", Paths.LOCALE + "/experiences/quest/\\d+"));

    private final Map<String, String> pathsByHost;

    GameStore(Map<String, String> pathsByHost) {
        this.pathsByHost = pathsByHost;
    }

    public Set<String> hosts() {
        return pathsByHost.keySet();
    }

    /** The store this page belongs to, by host and path; empty for any other page. CatalogSanitizer also checks the rest of the URL. */
    public static Optional<GameStore> of(String url) {
        if (url == null) return Optional.empty();
        try {
            URI page = new URI(url);
            return Arrays.stream(values()).filter(store -> store.sells(page)).findFirst();
        } catch (URISyntaxException e) {
            return Optional.empty();
        }
    }

    private boolean sells(URI page) {
        String path = page.getHost() == null ? null : pathsByHost.get(page.getHost());
        return path != null && Pattern.compile(path + "/?", Pattern.CASE_INSENSITIVE).matcher(page.getRawPath()).matches();
    }

    private static final class Paths {
        static final String ANY = ".*";
        static final String LOCALE = "(/[a-z]{2}(-[a-z0-9]{2,4})?)?";
        static final String SLUG = "[\\w-]+";
        /** The 12-character product id, which may carry a 4-digit SKU. */
        static final String MICROSOFT_ID = "[a-z0-9]{12}(/\\d{4})?";
        static final String GOG_GAME = LOCALE + "/game/" + SLUG;
    }
}
