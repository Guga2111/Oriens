package com.oriens.oriens_api.entertainment.domain;

import java.util.*;

/**
 * The genres of the Resumo, shared by the three sources, with their pt-BR labels. Each one lists the names TMDB (pt-BR
 * and en-US), IGDB and Google Books give it, compared without case: "Science Fiction" (TMDB) and "Science fiction"
 * (IGDB) are the same genre. A name no genre lists counts as {@link #OTHER}.
 */
public enum MediaGenre {
    ACTION("Ação", "ação", "action", "hack and slash", "beat 'em up"),
    ADVENTURE("Aventura", "aventura", "adventure", "point-and-click"),
    ANIMATION("Animação", "animação", "animation"),
    BIOGRAPHY("Biografia", "biografia", "biography", "biography & autobiography"),
    COMEDY("Comédia", "comédia", "comedy", "humor"),
    COMICS("Quadrinhos", "quadrinhos", "mangá", "manga", "comics & graphic novels"),
    CRIME("Crime", "crime", "true crime"),
    DOCUMENTARY("Documentário", "documentário", "documentary"),
    DRAMA("Drama", "drama"),
    FAMILY("Família", "família", "family", "kids"),
    FANTASY("Fantasia", "fantasia", "fantasy", "fantasy & magic"),
    FICTION("Ficção", "ficção", "fiction", "literary", "juvenile fiction", "young adult fiction"),
    FIGHTING("Luta", "luta", "fighting"),
    HISTORY("História", "história", "history", "historical"),
    HORROR("Terror", "terror", "horror"),
    INDIE("Indie", "indie"),
    MUSIC("Música", "música", "music"),
    MYSTERY("Mistério", "mistério", "mystery", "mystery & detective"),
    PLATFORM("Plataforma", "plataforma", "platform"),
    POETRY("Poesia", "poesia", "poetry"),
    PUZZLE("Quebra-cabeça", "quebra-cabeça", "puzzle"),
    RACING("Corrida", "corrida", "racing"),
    ROMANCE("Romance", "romance"),
    RPG("RPG", "rpg", "role-playing (rpg)"),
    SCIENCE_FICTION("Ficção científica", "ficção científica", "science fiction", "sci-fi"),
    SHOOTER("Tiro", "tiro", "shooter"),
    SIMULATION("Simulação", "simulação", "simulation", "simulator"),
    SPORTS("Esportes", "esportes", "sport", "sports", "sports & recreation"),
    STRATEGY("Estratégia", "estratégia", "strategy", "real time strategy (rts)", "turn-based strategy (tbs)", "tactical", "moba"),
    THRILLER("Thriller", "thriller", "thrillers", "suspense"),
    WAR("Guerra", "guerra", "war", "war & politics"),
    WESTERN("Faroeste", "faroeste", "western", "westerns"),
    OTHER("Outros");

    /** TMDB's series genres that join two genres. */
    private static final Map<String, List<MediaGenre>> COMPOUND = Map.of(
        "action & adventure", List.of(ACTION, ADVENTURE),
        "sci-fi & fantasy", List.of(SCIENCE_FICTION, FANTASY));
    private static final Map<String, List<MediaGenre>> BY_NAME = byName();

    private final String label;
    private final List<String> names;

    MediaGenre(String label, String... names) {
        this.label = label;
        this.names = List.of(names);
    }

    public String label() { return label; }

    /**
     * The genres of one item's source names, each once. A Google Books path ("Fiction / Science Fiction / General")
     * reads its most specific part that has a genre; a name without one is {@link #OTHER}.
     */
    public static Set<MediaGenre> of(Collection<String> names) {
        Set<MediaGenre> genres = EnumSet.noneOf(MediaGenre.class);
        for (String name : names) if (name != null && !name.isBlank()) genres.addAll(of(name));
        return genres;
    }

    private static List<MediaGenre> of(String name) {
        String[] parts = name.split("/");
        for (int k = parts.length - 1; k >= 0; k--) {
            List<MediaGenre> found = BY_NAME.get(parts[k].strip().toLowerCase(Locale.ROOT));
            if (found != null) return found;
        }
        return List.of(OTHER);
    }

    private static Map<String, List<MediaGenre>> byName() {
        Map<String, List<MediaGenre>> map = new HashMap<>(COMPOUND);
        for (MediaGenre genre : values())
            for (String name : genre.names)
                if (map.put(name, List.of(genre)) != null) throw new IllegalStateException("Genre name listed twice: " + name);
        return Map.copyOf(map);
    }
}
