package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CatalogProvidersTest {
    @Test
    void selectsTheAdapterNamedByTheTypeProperty() {
        var video = new FakeCatalogProvider("fake-video");
        var providers = new CatalogProviders(new EntertainmentProperties(Map.of(MediaType.MOVIE, "fake-video")),
            List.of(video, new FakeCatalogProvider("fake-games")));
        assertThat(providers.forType(MediaType.MOVIE)).containsSame(video);
    }

    @Test
    void typeWithoutPropertyOrWithoutAdapterBeanIsUnavailable() {
        var providers = new CatalogProviders(new EntertainmentProperties(Map.of(MediaType.GAME, "igdb")),
            List.of(new FakeCatalogProvider("fake-video")));
        assertThat(providers.forType(MediaType.GAME)).as("adapter without credentials is not a bean").isEmpty();
        assertThat(providers.forType(MediaType.BOOK)).as("no property").isEmpty();
    }

    @Test
    void startsWithNoPropertiesAndNoAdapters() {
        var providers = new CatalogProviders(new EntertainmentProperties(null), List.of());
        for (MediaType type : MediaType.values()) assertThat(providers.forType(type)).isEmpty();
    }

    @Test
    void rejectsTwoAdaptersWithTheSameId() {
        assertThatThrownBy(() -> new CatalogProviders(new EntertainmentProperties(Map.of()),
            List.of(new FakeCatalogProvider("x"), new FakeCatalogProvider("x")))).isInstanceOf(IllegalStateException.class);
    }
}
