package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import com.oriens.oriens_api.entertainment.application.CatalogProvider;
import com.oriens.oriens_api.entertainment.application.CatalogProviders;
import com.oriens.oriens_api.entertainment.application.EntertainmentProperties;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Task #228: the adapter exists only with the key, and books pick it by property. */
class GoogleBooksConfigurationTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withUserConfiguration(GoogleBooksConfiguration.class);

    @Test
    void withoutTheKeyThereIsNoAdapter() {
        context.run(c -> assertThat(c).doesNotHaveBean(GoogleBooksCatalogProvider.class));
        context.withPropertyValues("GOOGLE_BOOKS_API_KEY= ").run(c -> assertThat(c).doesNotHaveBean(GoogleBooksCatalogProvider.class));
    }

    @Test
    void withTheKeyBooksComeFromGoogleBooks() {
        context.withPropertyValues("GOOGLE_BOOKS_API_KEY=synthetic-key").run(c -> {
            GoogleBooksCatalogProvider books = c.getBean(GoogleBooksCatalogProvider.class);
            CatalogProviders providers = new CatalogProviders(new EntertainmentProperties(
                Map.of(MediaType.BOOK, GoogleBooksCatalogProvider.ID)), List.<CatalogProvider>of(books));

            assertThat(providers.forType(MediaType.BOOK)).containsSame(books);
            assertThat(providers.forType(MediaType.GAME)).isEmpty();
        });
    }
}
