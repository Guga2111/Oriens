package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import com.oriens.oriens_api.entertainment.application.DiscoverCapabilities;
import com.oriens.oriens_api.entertainment.application.DiscoverPage;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery;
import com.oriens.oriens_api.entertainment.application.DiscoverQuery.Order;
import com.oriens.oriens_api.entertainment.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Task #238: Google Books discovery against recorded responses (fixtures/googlebooks), never the network. */
class GoogleBooksDiscoveryTest {
    private static final String KEY = "synthetic-google-books-key-0123456789";
    private static final String API = "https://www.googleapis.com/books/v1";

    private MockRestServiceServer server;
    private GoogleBooksCatalogProvider books;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = GoogleBooksConfiguration.client(KEY);
        server = MockRestServiceServer.bindTo(builder).build();
        books = new GoogleBooksCatalogProvider(builder.build());
    }

    @Test
    void booksOnlyDiscoverByOneSubjectInRelevanceOrNewestOrder() {
        DiscoverCapabilities can = books.discovery(MediaType.BOOK).orElseThrow();

        assertThat(can.genres()).extracting(DiscoverCapabilities.Genre::id).contains(MediaGenre.FANTASY, MediaGenre.POETRY)
            .doesNotContain(MediaGenre.RPG, MediaGenre.ACTION);
        assertThat(can.singleGenre()).isTrue();
        assertThat(can.genreRequired()).isTrue();
        assertThat(can.rating()).as("no rating slider").isFalse();
        assertThat(can.runtime()).as("no runtime slider").isFalse();
        assertThat(can.decades()).isFalse();
        assertThat(can.ageRatings()).isEmpty();
        assertThat(can.platforms()).isEmpty();
        assertThat(can.orders()).containsExactly(Order.RELEVANCE, Order.RELEASE);
        assertThat(can.direction()).isFalse();
        assertThat(books.discovery(MediaType.GAME)).isEmpty();
    }

    @Test
    void aSubjectBecomesTheQuotedSubjectKeywordAndGooglesOrderIsKept() {
        server.expect(requestTo(API + "/volumes?q=subject%3A%22Science%20Fiction%22&orderBy=newest&startIndex=20&maxResults=20"
                + "&printType=books&country=BR"))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header("X-Goog-Api-Key", KEY))
            .andExpect(request -> assertThat(request.getURI().toString()).doesNotContain(KEY))
            .andRespond(withSuccess(new ClassPathResource("fixtures/googlebooks/discover-fantasy.json"), APPLICATION_JSON));
        server.expect(requestTo(API + "/volumes?q=subject%3A%22Fantasy%22&orderBy=relevance&startIndex=0&maxResults=20"
                + "&printType=books&country=BR"))
            .andRespond(withSuccess(new ClassPathResource("fixtures/googlebooks/discover-fantasy.json"), APPLICATION_JSON));

        DiscoverPage newest = books.discover(query(MediaGenre.SCIENCE_FICTION, Order.RELEASE, 2));
        DiscoverPage relevant = books.discover(query(MediaGenre.FANTASY, Order.RELEVANCE, 1));

        server.verify();
        assertThat(newest.items()).as("Google's order, a volume repeated on the page kept at its first place")
            .extracting(CatalogItem::ref).containsExactly(new ExternalRef("googlebooks", "Fa1tasiaAAAJ"),
                new ExternalRef("googlebooks", "Fa2tasiaAAAJ"));
        assertThat(newest.items().getFirst().sourceUrl()).isEqualTo("https://books.google.com/books?id=Fa1tasiaAAAJ");
        assertThat(newest.items().getFirst().externalRating()).isNull();
        assertThat(newest.hasMore()).as("a page short of 20 is the last").isFalse();
        assertThat(relevant.items()).hasSize(2);
    }

    private static DiscoverQuery query(MediaGenre subject, Order order, int page) {
        return new DiscoverQuery(MediaType.BOOK, Set.of(subject), null, Set.of(), Set.of(), null, null, null, null, order,
            Sort.Direction.DESC, page);
    }
}
