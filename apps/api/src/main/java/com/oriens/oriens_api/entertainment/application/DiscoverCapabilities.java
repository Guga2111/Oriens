package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.application.DiscoverQuery.AgeRating;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Platform;
import com.oriens.oriens_api.entertainment.domain.MediaGenre;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.Collection;
import java.util.List;

/**
 * What one source can filter and order by for one type: the panel shows only these filters, and CatalogDiscovery
 * refuses any other. {@code genres} carry their pt-BR labels; {@code singleGenre}: at most one genre at a time;
 * {@code genreRequired}: discovery needs one (Google Books has no query without a subject). {@code orders} lists the
 * default first; without {@code direction} each order has its source's fixed direction, sent as DESC.
 */
@Schema(name = "EntertainmentDiscoverCapabilities")
public record DiscoverCapabilities(List<Genre> genres, boolean singleGenre, boolean genreRequired, boolean decades,
                                   List<AgeRating> ageRatings, List<Platform> platforms, boolean rating, boolean runtime,
                                   List<Order> orders, boolean direction) {
    public DiscoverCapabilities {
        genres = List.copyOf(genres);
        ageRatings = List.copyOf(ageRatings);
        platforms = List.copyOf(platforms);
        orders = List.copyOf(orders);
        if (orders.isEmpty()) throw new IllegalArgumentException("A source discovers in at least one order");
    }

    /** A genre the source can filter by, with its pt-BR label. */
    @Schema(name = "EntertainmentDiscoverGenre")
    public record Genre(MediaGenre id, String label) {}

    /** The options of genres, in the given order, each with its label. */
    public static List<Genre> genres(Collection<MediaGenre> genres) {
        return genres.stream().map(g -> new Genre(g, g.label())).toList();
    }

    public boolean offers(MediaGenre genre) {
        return genres.stream().anyMatch(g -> g.id() == genre);
    }

    public Order defaultOrder() {
        return orders.getFirst();
    }
}
