package com.oriens.oriens_api.entertainment.application;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LibraryViewsTest {
    @Test
    void bookPercentRoundsToTheNearestWholePercent() {
        assertThat(LibraryViews.percent(80, 336)).isEqualTo(24);
        assertThat(LibraryViews.percent(24, 336)).isEqualTo(7);
        assertThat(LibraryViews.percent(336, 336)).isEqualTo(100);
    }

    @Test
    void bookPercentNeedsATotalAndNeverPassesOneHundred() {
        assertThat(LibraryViews.percent(10, null)).isNull();
        assertThat(LibraryViews.percent(10, 0)).isNull();
        assertThat(LibraryViews.percent(400, 336)).isEqualTo(100);
    }
}
