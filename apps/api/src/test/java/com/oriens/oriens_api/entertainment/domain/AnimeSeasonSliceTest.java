package com.oriens.oriens_api.entertainment.domain;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Task #226: the slice rule of the spec, with the anime-lists entries it names. */
class AnimeSeasonSliceTest {
    private static final AnimeSeasonSlice FRIEREN_1 = new AnimeSeasonSlice("17617", 209867, 1, 0, 1);
    private static final AnimeSeasonSlice FRIEREN_2 = new AnimeSeasonSlice("18886", 209867, 1, 28, 2);
    private static final AnimeSeasonSlice JUJUTSU_2 = new AnimeSeasonSlice("17196", 95479, 2, 0, 2);
    private static final List<AnimeSeasonSlice> SERIES = List.of(FRIEREN_2, FRIEREN_1, JUJUTSU_2);

    @Test
    void aSliceRunsToTheNextOffsetOfItsSeasonAndTheLastOneToTheSeasonEnd() {
        assertThat(FRIEREN_1.episodeCount(SERIES, 38)).as("next offset 28 − 0").isEqualTo(28);
        assertThat(FRIEREN_2.episodeCount(SERIES, 38)).as("38 − 28").isEqualTo(10);
        assertThat(JUJUTSU_2.episodeCount(SERIES, 23)).as("only slice of its season: the whole season").isEqualTo(23);
        assertThat(FRIEREN_2.episodeCount(SERIES, 20)).as("TMDB does not list its episodes yet").isZero();
    }

    @Test
    void theTitleNamesTheJapaneseSeasonAndFallsBackToTheTmdbSeason() {
        assertThat(FRIEREN_2.title("Frieren e a Jornada para o Além")).isEqualTo("Frieren e a Jornada para o Além — 2ª temporada");
        assertThat(new AnimeSeasonSlice("102", 35790, 1, 0, null).title("Sakura Card Captors")).isEqualTo("Sakura Card Captors — 1ª temporada");
    }
}
