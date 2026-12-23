package com.oriens.oriens_api.entertainment.adapter.googlebooks;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import com.oriens.oriens_api.entertainment.application.*;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Group;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Item;
import com.oriens.oriens_api.entertainment.application.CatalogSearchResult.Status;
import com.oriens.oriens_api.entertainment.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.LoggerFactory;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Task #228: the Google Books adapter against recorded responses (fixtures/googlebooks), never the network. */
@ExtendWith(OutputCaptureExtension.class)
class GoogleBooksCatalogProviderTest {
    private static final String KEY = "synthetic-google-books-key-0123456789";
    private static final String API = "https://www.googleapis.com/books/v1";
    private static final String SEARCH = API + "/volumes?q=torto%20arado%20%26%20cia&maxResults=40&printType=books&country=BR";
    private static final ExternalRef TORTO_ARADO = new ExternalRef("googlebooks", "zV4mEAAAQBAJ");

    private MockRestServiceServer server;
    private GoogleBooksCatalogProvider books;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = GoogleBooksConfiguration.client(KEY);
        server = MockRestServiceServer.bindTo(builder).build();
        books = new GoogleBooksCatalogProvider(builder.build());
    }

    @Test
    void searchKeepsGooglesOrderAndSendsTheKeyOnlyInItsHeader() {
        server.expect(requestTo(SEARCH)).andExpect(method(HttpMethod.GET))
            .andExpect(header("X-Goog-Api-Key", KEY))
            .andExpect(request -> assertThat(request.getURI().toString()).doesNotContain(KEY).doesNotContain("key="))
            .andRespond(json("search-volumes.json"));

        List<CatalogItem> found = books.search("torto arado & cia", Set.of(MediaType.BOOK, MediaType.MOVIE));

        server.verify();
        assertThat(found).as("Google's order, a repeated volume at its first place, a volume without title dropped")
            .extracting(i -> i.ref().externalId()).containsExactly("zV4mEAAAQBAJ", "Ab3xDwAAQBAJ", "Qq9aBQAAQBAJ");
        CatalogItem first = found.getFirst();
        assertThat(first.type()).isEqualTo(MediaType.BOOK);
        assertThat(first.title()).isEqualTo("Torto arado");
        assertThat(first.releaseDate()).isEqualTo(LocalDate.of(2019, 8, 1));
        assertThat(first.releaseYear()).isEqualTo(2019);
        assertThat(first.pageCount()).isEqualTo(264);
        assertThat(first.isbn()).as("ISBN-13 first").isEqualTo("9786580309313");
        assertThat(first.edition()).as("the publisher names the edition").isEqualTo("Todavia");
        assertThat(first.genres()).containsExactly("Fiction");
        assertThat(first.sourceUrl()).as("Google's canonical page").isEqualTo("https://books.google.com/books/about/Torto_arado.html?hl=&id=zV4mEAAAQBAJ");
        assertThat(first.authors()).containsExactly("Itamar Vieira Junior");
        String thumbnail = "https://books.google.com/books/content?id=zV4mEAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api";
        assertThat(first.images()).as("search only has the thumbnail: HTTPS, without the page curl")
            .isEqualTo(new ImageSet(thumbnail, thumbnail, null));
        assertThat(found.get(2).images()).as("a cover off Google's hosts is no cover").isEqualTo(ImageSet.NONE);
        assertThat(found.get(2).releaseDate()).as("a month is not a date").isNull();
        assertThat(found.get(2).releaseYear()).isEqualTo(1987);
        assertThat(found.get(2).isbn()).as("only ISBNs").isNull();
    }

    @Test
    void theUnifiedSearchKeepsGooglesOrderAndLinksEachBookToItsPage() {
        server.expect(requestTo(API + "/volumes?q=Torto%20arado&maxResults=40&printType=books&country=BR"))
            .andRespond(json("search-volumes.json"));

        Group group = search().search("Torto   arado", Set.of(MediaType.BOOK)).groups().getFirst();

        server.verify();
        assertThat(group.status()).isEqualTo(Status.OK);
        assertThat(group.items()).extracting(Item::title)
            .containsExactly("Torto arado", "Torto arado: Edição especial", "A arte de arar a terra");
        assertThat(group.items()).extracting(Item::authors).containsExactly(
            List.of("Itamar Vieira Junior"), List.of("Itamar Vieira Junior"), List.of());
        assertThat(group.items()).extracting(Item::sourceUrl).containsExactly(
            "https://books.google.com/books/about/Torto_arado.html?hl=&id=zV4mEAAAQBAJ", "https://books.google.com/books?id=Ab3xDwAAQBAJ",
            "https://books.google.com/books?id=Qq9aBQAAQBAJ");
    }

    @Test
    void detailsReadTheEditionWithPagesIsbnPublisherDateCategoriesAndPlainText() {
        server.expect(requestTo(API + "/volumes/zV4mEAAAQBAJ?country=BR")).andExpect(header("X-Goog-Api-Key", KEY))
            .andRespond(json("volume-zV4mEAAAQBAJ.json"));

        CatalogItem book = CatalogSanitizer.item(books.details(TORTO_ARADO).orElseThrow());

        server.verify();
        assertThat(book.ref()).isEqualTo(TORTO_ARADO);
        assertThat(book.pageCount()).isEqualTo(264);
        assertThat(book.isbn()).isEqualTo("9786580309313");
        assertThat(book.edition()).isEqualTo("Todavia");
        assertThat(book.authors()).as("Google's order, without null entries").containsExactly("Itamar Vieira Junior", "Coautora Fictícia");
        assertThat(book.releaseDate()).isEqualTo(LocalDate.of(2019, 8, 1));
        assertThat(book.genres()).containsExactly("Fiction / Literary", "Fiction / Cultural Heritage");
        assertThat(book.description()).as("HTML reduced to text").isEqualTo(
            "Nas profundezas do sertão baiano, as irmãs Bibiana e Belonísia encontram uma velha faca.\nVencedor do Prêmio Jabuti & do Oceanos.");
        String base = "https://books.google.com/books/content?id=zV4mEAAAQBAJ&printsec=frontcover&img=1&zoom=";
        assertThat(book.images()).isEqualTo(new ImageSet(base + "1&imgtk=AFLRE7&source=gbs_api", base + "3&imgtk=AFLRE7&source=gbs_api", null));
        assertThat(book.sourceUrl()).isEqualTo("https://books.google.com/books/about/Torto_arado.html?hl=&id=zV4mEAAAQBAJ");
        assertThat(book.bookOffer()).isEqualTo(new BookOffer(BookOffer.Saleability.FOR_SALE,
            "https://play.google.com/store/books/details?id=zV4mEAAAQBAJ&rdid=book-zV4mEAAAQBAJ&rdot=1&source=gbs_api",
            BookOffer.Viewability.PARTIAL, "https://play.google.com/books/reader?id=zV4mEAAAQBAJ&hl=&source=gbs_api",
            List.of(BookOffer.EbookFormat.EPUB)));
        assertThat(book.runtimeMinutes()).isNull();
        assertThat(book.externalRating()).isNull();
    }

    @Test
    void aBookWithoutCoverOrPageCountIsAccepted() {
        server.expect(requestTo(API + "/volumes/Ab3xDwAAQBAJ?country=BR")).andRespond(json("volume-Ab3xDwAAQBAJ.json"));

        CatalogItem book = CatalogSanitizer.item(books.details(new ExternalRef("googlebooks", "Ab3xDwAAQBAJ")).orElseThrow());

        server.verify();
        assertThat(book.title()).isEqualTo("Torto arado: Edição especial");
        assertThat(book.images()).as("the UI shows the placeholder").isEqualTo(ImageSet.NONE);
        assertThat(book.pageCount()).as("the reader types the total in the cycle").isNull();
        assertThat(book.edition()).isNull();
        assertThat(book.authors()).containsExactly("Itamar Vieira Junior");
        assertThat(book.isbn()).isNull();
        assertThat(book.releaseDate()).as("a year is not a date").isNull();
        assertThat(book.releaseYear()).isEqualTo(2023);
        assertThat(book.bookOffer()).as("not for sale and no pages to read: no link to either")
            .isEqualTo(new BookOffer(BookOffer.Saleability.NOT_FOR_SALE, null, null, null, List.of()));
        assertThat(book.sourceUrl()).as("neither another volume's page nor another host").isEqualTo("https://books.google.com/books?id=Ab3xDwAAQBAJ");
    }

    @Test
    void whatGoogleDoesNotSayAboutBuyingAndReadingStaysAbsent() {
        String detail = API + "/volumes/zV4mEAAAQBAJ?country=BR";
        for (String extra : List.of("", ",\"saleInfo\":null,\"accessInfo\":null", ",\"saleInfo\":{},\"accessInfo\":{\"epub\":{},\"pdf\":null}",
                ",\"saleInfo\":{\"saleability\":\"RENTAL\"},\"accessInfo\":{\"viewability\":\"UNKNOWN\"}"))
            server.expect(requestTo(detail)).andRespond(withSuccess(
                "{\"id\":\"zV4mEAAAQBAJ\",\"volumeInfo\":{\"title\":\"Torto arado\"}" + extra + "}", APPLICATION_JSON));

        for (int i = 0; i < 4; i++) {
            CatalogItem book = CatalogSanitizer.item(books.details(TORTO_ARADO).orElseThrow());
            assertThat(book.bookOffer()).isEqualTo(BookOffer.NONE);
            assertThat(book.sourceUrl()).isEqualTo("https://books.google.com/books?id=zV4mEAAAQBAJ");
        }
        server.verify();
    }

    @Test
    void googlesPlainHttpLinksMoveToHttpsAndStillNeedTheRightHostAndVolume() {
        String about = "books.google.com/books/about/Torto_arado.html?id=zV4mEAAAQBAJ", info = "books.google.com/books?id=zV4mEAAAQBAJ&hl=";
        String buy = "play.google.com/store/books/details?id=zV4mEAAAQBAJ", reader = "play.google.com/books/reader?id=zV4mEAAAQBAJ&hl=";
        linked("http://" + about, "http://" + info, "http://" + buy, "http://" + reader);
        linked("http://books.google.com/books/about/Outro.html?id=OutroVolume", "http://" + info, "http://" + buy, "http://" + reader);
        linked("http://books.google.com/books/about/Outro.html?id=OutroVolume", "http://books.example.com/books?id=zV4mEAAAQBAJ",
            "http://play.example.com/store/books/details?id=zV4mEAAAQBAJ", "http://play.google.com.example.com/books/reader?id=zV4mEAAAQBAJ");

        CatalogItem canonical = CatalogSanitizer.item(books.details(TORTO_ARADO).orElseThrow());
        assertThat(canonical.sourceUrl()).isEqualTo("https://" + about);
        assertThat(canonical.bookOffer().buyUrl()).isEqualTo("https://" + buy);
        assertThat(canonical.bookOffer().readerUrl()).isEqualTo("https://" + reader);
        CatalogItem byInfo = CatalogSanitizer.item(books.details(TORTO_ARADO).orElseThrow());
        assertThat(byInfo.sourceUrl()).as("another volume's page gives way to this volume's").isEqualTo("https://" + info);
        CatalogItem foreign = CatalogSanitizer.item(books.details(TORTO_ARADO).orElseThrow());
        assertThat(foreign.sourceUrl()).as("the address by id").isEqualTo("https://books.google.com/books?id=zV4mEAAAQBAJ");
        assertThat(foreign.bookOffer().buyUrl()).isNull();
        assertThat(foreign.bookOffer().readerUrl()).isNull();
        server.verify();
    }

    private void linked(String canonical, String info, String buy, String reader) {
        server.expect(requestTo(API + "/volumes/zV4mEAAAQBAJ?country=BR")).andRespond(withSuccess("""
            {"id":"zV4mEAAAQBAJ","volumeInfo":{"title":"Torto arado","canonicalVolumeLink":"%s","infoLink":"%s"},
             "saleInfo":{"saleability":"FOR_SALE","buyLink":"%s"},"accessInfo":{"viewability":"PARTIAL","webReaderLink":"%s"}}
            """.formatted(canonical, info, buy, reader), APPLICATION_JSON));
    }

    @Test
    void anUnknownVolumeIsEmptyAndAForeignOrMalformedRefNeverCallsGoogle() {
        server.expect(requestTo(API + "/volumes/zzzzzzzzzzzz?country=BR"))
            .andRespond(withStatus(HttpStatus.NOT_FOUND).contentType(APPLICATION_JSON)
                .body(new ClassPathResource("fixtures/googlebooks/error-404.json")));

        assertThat(books.details(new ExternalRef("googlebooks", "zzzzzzzzzzzz"))).isEmpty();
        assertThat(books.details(new ExternalRef("igdb", "zV4mEAAAQBAJ"))).isEmpty();
        assertThat(books.details(new ExternalRef("googlebooks", "../volumes?q=x"))).isEmpty();
        assertThat(books.details(new ExternalRef("googlebooks", null))).isEmpty();
        assertThat(books.search("torto arado", Set.of(MediaType.MOVIE))).isEmpty();
        assertThat(books.releases(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31), Set.of(MediaType.BOOK)))
            .as("Google Books has no trending releases").isEmpty();
        assertThat(books.episodes(TORTO_ARADO, 1)).isEmpty();
        server.verify();
    }

    @Test
    void quotaErrorsAndNetworkFailuresAreSourceFailuresAndTheKeyNeverReachesALog(CapturedOutput output) {
        Logger http = (Logger) LoggerFactory.getLogger("org.springframework.web.client");
        Level previous = http.getLevel();
        http.setLevel(Level.TRACE);
        try {
            String detail = API + "/volumes/zV4mEAAAQBAJ?country=BR";
            server.expect(requestTo(detail)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).contentType(APPLICATION_JSON)
                .body(new ClassPathResource("fixtures/googlebooks/error-429.json")));
            server.expect(requestTo(detail)).andRespond(withServerError());
            server.expect(requestTo(detail)).andRespond(withSuccess("{not json", APPLICATION_JSON));
            server.expect(requestTo(detail)).andRespond(withException(new IOException("connection reset")));
            server.expect(requestTo(API + "/volumes?q=torto%20arado&maxResults=40&printType=books&country=BR"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
            for (String expected : List.of("rate limit (429)", "status 500", "unreadable", "request failed"))
                assertThatThrownBy(() -> books.details(TORTO_ARADO)).isInstanceOf(CatalogSourceException.class)
                    .hasMessageContaining(expected).satisfies(e -> assertThat(e.getMessage()).doesNotContain(KEY));
            Group failed = search().search("torto arado", Set.of(MediaType.BOOK)).groups().getFirst();
            assertThat(failed.status()).isEqualTo(Status.FAILED);
            assertThat(failed.message()).isEqualTo("Livros indisponíveis no momento.");

            server.verify();
            assertThat(output.getAll()).contains("Catalog search failed provider=googlebooks").doesNotContain(KEY);
        } finally {
            http.setLevel(previous);
        }
    }

    private CatalogSearch search() {
        return new CatalogSearch(new CatalogProviders(
            new EntertainmentProperties(Map.of(MediaType.BOOK, GoogleBooksCatalogProvider.ID)), List.of(books)));
    }

    private static ResponseCreator json(String fixture) {
        return withSuccess(new ClassPathResource("fixtures/googlebooks/" + fixture), APPLICATION_JSON);
    }
}
