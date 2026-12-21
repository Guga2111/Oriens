package com.oriens.oriens_api.entertainment.domain;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static com.oriens.oriens_api.entertainment.domain.MediaGenre.*;
import static org.assertj.core.api.Assertions.assertThat;

/** The genre table shared by TMDB, IGDB and Google Books. */
class MediaGenreTest {
    @Test
    void scienceFictionFromTmdbAndIgdbIsOneGenre() {
        assertThat(MediaGenre.of(List.of("Science Fiction"))).as("TMDB en-US").containsExactly(SCIENCE_FICTION);
        assertThat(MediaGenre.of(List.of("Science fiction"))).as("IGDB").containsExactly(SCIENCE_FICTION);
        assertThat(MediaGenre.of(List.of("Ficção científica"))).as("TMDB pt-BR").containsExactly(SCIENCE_FICTION);
        assertThat(SCIENCE_FICTION.label()).isEqualTo("Ficção científica");
    }

    @Test
    void tmdbSeriesGenresThatJoinTwoCountInBoth() {
        assertThat(MediaGenre.of(List.of("Animação", "Sci-Fi & Fantasy"))).containsExactly(ANIMATION, FANTASY, SCIENCE_FICTION);
        assertThat(MediaGenre.of(List.of("Action & Adventure"))).containsExactly(ACTION, ADVENTURE);
    }

    @Test
    void igdbGenresMapToTheSharedOnes() {
        assertThat(MediaGenre.of(List.of("Role-playing (RPG)", "Adventure"))).containsExactly(ADVENTURE, RPG);
        assertThat(MediaGenre.of(List.of("Hack and slash/Beat 'em up"))).containsExactly(ACTION);
        assertThat(MediaGenre.of(List.of("Turn-based strategy (TBS)", "Tactical"))).containsExactly(STRATEGY);
    }

    @Test
    void aGoogleBooksPathReadsItsMostSpecificKnownPart() {
        assertThat(MediaGenre.of(List.of("Fiction / Science Fiction / General"))).containsExactly(SCIENCE_FICTION);
        assertThat(MediaGenre.of(List.of("Fiction / Literary", "Fiction / Cultural Heritage"))).as("once").containsExactly(FICTION);
        assertThat(MediaGenre.of(List.of("Juvenile Fiction / Fantasy & Magic"))).containsExactly(FANTASY);
    }

    @Test
    void aNameWithoutGenreIsOtherAndNoNameIsNoGenre() {
        assertThat(MediaGenre.of(List.of("Card & Board Game"))).containsExactly(OTHER);
        assertThat(OTHER.label()).isEqualTo("Outros");
        assertThat(MediaGenre.of(Arrays.asList(null, " "))).isEmpty();
        assertThat(MediaGenre.of(List.of())).isEmpty();
    }
}
