package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.entertainment.domain.BookOffer.EbookFormat;
import com.oriens.oriens_api.entertainment.domain.BookOffer.Saleability;
import com.oriens.oriens_api.entertainment.domain.BookOffer.Viewability;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class CatalogSanitizerTest {
    @Test
    void keepsHttpsImagesOnAllowedHosts() {
        assertThat(CatalogSanitizer.image("https://image.tmdb.org/t/p/w342/x.jpg")).isEqualTo("https://image.tmdb.org/t/p/w342/x.jpg");
        assertThat(CatalogSanitizer.image("https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg")).isNotNull();
        assertThat(CatalogSanitizer.image("https://books.google.com/books/content?id=1&printsec=frontcover&img=1")).isNotNull();
        assertThat(CatalogSanitizer.image("https://books.googleusercontent.com/x")).isNotNull();
    }

    @Test
    void watchOptionsKeepOnlyTheTmdbPageAndPlainBoundedNames() {
        String page = "https://www.themoviedb.org/movie/550-fight-club/watch?locale=BR";
        WatchOptions clean = CatalogSanitizer.watch(new WatchOptions(page, List.of(
            new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("<i>Netflix</i>", "HBO Max  Amazon Channel", "Netflix", "x".repeat(300))),
            new WatchOffer(WatchOffer.Kind.RENT, List.of(" ")))));

        assertThat(clean.url()).isEqualTo(page);
        assertThat(clean.offers()).as("a kind without names is dropped").containsExactly(
            new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("Netflix", "HBO Max Amazon Channel", "x".repeat(200))));
        for (String unsafe : new String[] {null, "http://www.themoviedb.org/movie/550/watch", "https://www.themoviedb.org.evil.example/watch",
            "https://user@www.themoviedb.org/watch", "https://www.justwatch.com/br", "javascript:alert(1)"})
            assertThat(CatalogSanitizer.watch(new WatchOptions(unsafe, List.of())).url()).as("%s", unsafe).isNull();
    }

    @Test
    void trailersKeepOnlyTheExactPageOfAYouTubeVideoAndPlainTitles() {
        String page = "https://www.youtube.com/watch?v=Way9Dexny3w";
        assertThat(CatalogSanitizer.related(new RelatedContent(List.of(), List.of(new Trailer("<b>Trailer</b> oficial", page),
            new Trailer("<i></i>", page), new Trailer("x".repeat(300), page)))).trailers())
            .containsExactly(new Trailer("Trailer oficial", page), new Trailer("x".repeat(200), page));
        for (String unsafe : new String[] {null, "http://www.youtube.com/watch?v=Way9Dexny3w", "https://youtu.be/Way9Dexny3w",
            "https://www.youtube.com.evil.example/watch?v=Way9Dexny3w", "https://user@www.youtube.com/watch?v=Way9Dexny3w",
            "https://www.youtube.com/redirect?q=Way9Dexny3w", page + "&list=x", page + "\n", page.replace("Way9", "Wa9"), "javascript:alert(1)"})
            assertThat(CatalogSanitizer.related(new RelatedContent(List.of(), List.of(new Trailer("Trailer", unsafe)))).trailers())
                .as("%s", unsafe).isEmpty();
    }

    @Test
    void relatedWorksWithoutATitleAreDroppedAndTheirImagesFollowTheAllowlist() {
        ExternalRef ref = new ExternalRef("tmdb", "movie:1");
        List<RelatedWork> clean = CatalogSanitizer.related(new RelatedContent(List.of(
            new RelatedWork(RelatedWork.Relation.FRANCHISE, work(ref, "<b>Duna</b>", "http://image.tmdb.org/t/p/w342/a.jpg")),
            new RelatedWork(RelatedWork.Relation.FRANCHISE, work(ref, " ", null))), List.of())).works();

        assertThat(clean).singleElement().satisfies(work -> {
            assertThat(work.item().title()).isEqualTo("Duna");
            assertThat(work.item().images().cover()).as("plain HTTP").isNull();
        });
    }

    private static CatalogItem work(ExternalRef ref, String title, String cover) {
        return new CatalogItem(ref, MediaType.MOVIE, title, null, null, null, null, new ImageSet(cover, null, null), List.of(),
            null, null, List.of(), List.of(), null, null, null, false, null, List.of());
    }

    @Test
    void dropsImagesOutsideTheAllowlist() {
        assertThat(CatalogSanitizer.image("http://image.tmdb.org/t/p/w342/x.jpg")).as("plain HTTP").isNull();
        assertThat(CatalogSanitizer.image("https://evil.example/x.jpg")).isNull();
        assertThat(CatalogSanitizer.image("https://image.tmdb.org.evil.example/x.jpg")).as("suffix trick").isNull();
        assertThat(CatalogSanitizer.image("https://user@image.tmdb.org/x.jpg")).as("credentials").isNull();
        assertThat(CatalogSanitizer.image("https://image.tmdb.org:8443/x.jpg")).as("custom port").isNull();
        assertThat(CatalogSanitizer.image("javascript:alert(1)")).isNull();
        assertThat(CatalogSanitizer.image("//image.tmdb.org/x.jpg")).as("scheme-relative").isNull();
        assertThat(CatalogSanitizer.image("https://image.tmdb.org/" + "a".repeat(2100))).as("too long").isNull();
        assertThat(CatalogSanitizer.image("not a url")).isNull();
    }

    @Test
    void reducesSourceHtmlToText() {
        String html = "<p>Uma <b>elfa</b> &amp; seus amigos.</p><script>alert('x')</script><br/>Segunda&nbsp;linha"
            + "<style>p{}</style><img src=x onerror=alert(1)>";
        assertThat(CatalogSanitizer.text(html)).isEqualTo("Uma elfa & seus amigos.\n\nSegunda linha");
        assertThat(CatalogSanitizer.text("   <i></i> ")).isNull();
        assertThat(CatalogSanitizer.text("A < B")).isEqualTo("A < B");
    }

    @Test
    void boundsHostileMarkupBeforeParsing() {
        String hostile = "<script>".repeat(50_000) + "fim";
        long start = System.nanoTime();
        String text = CatalogSanitizer.text(hostile);
        assertThat(java.time.Duration.ofNanos(System.nanoTime() - start)).isLessThan(java.time.Duration.ofSeconds(2));
        assertThat(text).isNull();
        assertThat(CatalogSanitizer.text("a".repeat(30_000))).hasSize(CatalogSanitizer.TEXT_MAX);
    }

    @Test
    void sanitizesTheWholeItem() {
        CatalogItem raw = new CatalogItem(new ExternalRef("fake", "1"), MediaType.BOOK, "<b>Título</b>", null,
            "<p>Texto</p>", null, 2020, new ImageSet("https://books.google.com/c", "https://evil.example/c", "http://image.tmdb.org/b"),
            List.of("Fantasia", "<i>Fantasia</i>", " "), new BigDecimal("11"), -5, List.of(new SeasonInfo(-1, 1, 1, null)),
            List.of(), -1, "9788535914849-extra-long", "x".repeat(300), false, "https://books.google.com/books?id=1", List.of());
        CatalogItem clean = CatalogSanitizer.item(raw);
        assertThat(clean.title()).isEqualTo("Título");
        assertThat(clean.description()).isEqualTo("Texto");
        assertThat(clean.images()).isEqualTo(new ImageSet("https://books.google.com/c", null, null));
        assertThat(clean.genres()).containsExactly("Fantasia");
        assertThat(clean.externalRating()).as("outside 0–10").isNull();
        assertThat(clean.runtimeMinutes()).isNull();
        assertThat(clean.pageCount()).isNull();
        assertThat(clean.seasons()).isEmpty();
        assertThat(clean.isbn()).hasSize(20);
        assertThat(clean.edition()).hasSize(200);
        assertThat(clean.sourceUrl()).isEqualTo("https://books.google.com/books?id=1");
    }

    @Test
    void keepsAuthorsAsTrimmedBoundedPlainTextInTheSourceOrder() {
        List<String> raw = new java.util.ArrayList<>(List.of(" Machado de Assis ", "", "   ", "<b>Machado de Assis</b>", "y".repeat(300)));
        for (int n = 0; n < 30; n++) raw.add("Autor " + n);
        CatalogItem item = CatalogSanitizer.item(new CatalogItem(new ExternalRef("fake", "1"), MediaType.BOOK, "Livro", null, null,
            null, null, null, null, null, null, null, null, null, null, null, false, null, raw));
        assertThat(item.authors()).hasSize(CatalogSanitizer.NAMES_MAX);
        assertThat(item.authors().subList(0, 3)).containsExactly("Machado de Assis", "y".repeat(CatalogSanitizer.NAME_MAX), "Autor 0");
        assertThat(CatalogSanitizer.item(new CatalogItem(new ExternalRef("fake", "1"), MediaType.BOOK, "Livro", null, null,
            null, null, null, null, null, null, null, null, null, null, null, false, null, null)).authors()).isEmpty();
    }

    @Test
    void keepsSourcePagesOnlyOnTheirHosts() {
        CatalogItem page = new CatalogItem(new ExternalRef("fake", "1"), MediaType.BOOK, "Livro", null, null, null, null, null,
            null, null, null, null, null, null, null, null, false, "http://books.google.com/books?id=1", List.of());
        assertThat(CatalogSanitizer.item(page).sourceUrl()).as("plain HTTP").isNull();
        for (String url : List.of("https://evil.example/books?id=1", "https://books.google.com.evil.example/x",
            "javascript:alert(1)", "https://image.tmdb.org/t/p/w342/x.jpg"))
            assertThat(CatalogSanitizer.item(new CatalogItem(page.ref(), page.type(), "Livro", null, null, null, null, null, null,
                null, null, null, null, null, null, null, false, url, List.of())).sourceUrl()).as(url).isNull();
    }

    @Test
    void keepsOneHttpsPagePerStoreOnlyOnThatStoresHosts() {
        CatalogItem game = new CatalogItem(new ExternalRef("fake", "1"), MediaType.GAME, "Jogo", null, null, null, null, null,
            null, null, null, null, null, null, null, null, false, null, List.of());
        String steam = "https://store.steampowered.com/app/292030";

        CatalogItem clean = CatalogSanitizer.item(game.withGameDetails(List.of(
            new StoreLink(GameStore.NINTENDO, "https://www.nintendo.com/us/store/products/x/"),
            new StoreLink(GameStore.STEAM, "http://store.steampowered.com/app/1"),
            new StoreLink(GameStore.STEAM, steam),
            new StoreLink(GameStore.STEAM, "https://store.steampowered.com/app/2")), new TimeToBeat(0, 60)));
        assertThat(clean.stores()).containsExactly(new StoreLink(GameStore.STEAM, steam),
            new StoreLink(GameStore.NINTENDO, "https://www.nintendo.com/us/store/products/x/"));
        assertThat(clean.timeToBeat()).isEqualTo(new TimeToBeat(null, 60));
        assertThat(CatalogSanitizer.item(game.withGameDetails(List.of(), null)).timeToBeat()).as("unknown stays unknown").isNull();

        for (String unsafe : List.of("http://store.steampowered.com/app/1", "https://store.steampowered.com.evil.example/app/1",
            "https://user@store.steampowered.com/app/1", "https://store.steampowered.com:8443/app/1", "https://www.gog.com/game/x",
            "//store.steampowered.com/app/1", "javascript:alert(1)", steam + "/" + "a".repeat(2100)))
            assertThat(CatalogSanitizer.item(game.withGameDetails(List.of(new StoreLink(GameStore.STEAM, unsafe)), TimeToBeat.NONE)).stores())
                .as(unsafe).isEmpty();
        assertThat(GameStore.of("https://steamcommunity.com/app/1")).isEmpty();
        assertThat(GameStore.of("not a url")).isEmpty();
        assertThat(GameStore.of(null)).isEmpty();
    }

    @Test
    void aBookIsBoughtAndReadOnlyOnItsGooglePlayPages() {
        String store = "https://play.google.com/store/books/details?id=zV4mEAAAQBAJ&rdid=book-zV4mEAAAQBAJ&rdot=1&source=gbs_api";
        String reader = "https://play.google.com/books/reader?id=zV4mEAAAQBAJ&hl=&source=gbs_api";
        BookOffer offered = new BookOffer(Saleability.FOR_SALE, store, Viewability.PARTIAL, reader, List.of(EbookFormat.EPUB));

        assertThat(offer(offered)).isEqualTo(offered);
        assertThat(offer(new BookOffer(Saleability.NOT_FOR_SALE, store, null, reader, null)))
            .as("not for sale, nothing to read").isEqualTo(new BookOffer(Saleability.NOT_FOR_SALE, null, null, null, List.of()));
        assertThat(offer(new BookOffer(null, store, null, null, null)).buyUrl()).as("the source did not say it is for sale").isNull();
        for (String unsafe : List.of(store.replace("https", "http"), store.replace("play.google.com", "play.google.com.evil.example"),
            store.replace("https://", "https://user@"), store.replace("play.google.com", "play.google.com:8443"),
            "https://play.google.com/store/apps/details?id=com.supercell.clashofclans", "https://play.google.com/store/books",
            "https://play.google.com/store/books/details", "https://books.google.com/books?id=zV4mEAAAQBAJ", "javascript:alert(1)",
            "not a url", store + "a".repeat(2100))) {
            BookOffer clean = offer(new BookOffer(Saleability.FOR_SALE, unsafe, Viewability.ALL_PAGES, unsafe, List.of()));
            assertThat(clean).as(unsafe).isEqualTo(new BookOffer(Saleability.FOR_SALE, null, Viewability.ALL_PAGES, null, List.of()));
        }
    }

    private static BookOffer offer(BookOffer offer) {
        return CatalogSanitizer.item(new CatalogItem(new ExternalRef("fake", "1"), MediaType.BOOK, "Livro", null, null, null, null, null,
            null, null, null, null, null, null, null, null, false, null, List.of()).withBookOffer(offer)).bookOffer();
    }

    /** Hosts that also serve official and marketing pages count as the store only on their product paths. */
    @ParameterizedTest
    @CsvSource({
        "NINTENDO, https://www.nintendo.com/us/store/products/hades-ii-switch/, https://www.nintendo.com/us/gaming-systems/switch-2/",
        "NINTENDO, https://www.nintendo.com/pt-br/store/products/hades-ii-switch/, https://www.nintendo.com/us/store/games/best-sellers/",
        "NINTENDO, https://www.nintendo.com/store/products/hades-switch, https://www.nintendo.com/us/store/products/",
        "XBOX, https://www.xbox.com/en-us/games/store/hades/9p8dl6w0jbb8, https://www.xbox.com/en-US/games/halo-infinite",
        "XBOX, https://www.xbox.com/pt-BR/games/store/hades/9P8DL6W0JBB8/0010, https://www.xbox.com/games/halo-infinite",
        "XBOX, https://www.xbox.com/games/store/hades/9p8dl6w0jbb8, https://marketplace.xbox.com/en-US/Product/Limbo/66acd000-77fe-1000-9115-d80258410a5a",
        "MICROSOFT, https://www.microsoft.com/en-us/p/hades/9p8dl6w0jbb8, https://www.microsoft.com/en-us/store/games/windows",
        "MICROSOFT, https://www.microsoft.com/store/apps/9p8dl6w0jbb8, https://www.microsoft.com/games/flight-simulator",
        "MICROSOFT, https://www.microsoft.com/pt-br/store/p/hades/9p8dl6w0jbb8, https://www.microsoft.com/pt-br/",
        "MICROSOFT, https://www.microsoft.com/store/productId/9P8DL6W0JBB8, https://www.microsoft.com/store/apps/windows",
        "EPIC_GAMES, https://www.epicgames.com/store/en-US/p/hades, https://www.epicgames.com/fortnite/en-US/home",
        "EPIC_GAMES, https://www.epicgames.com/store/product/hades/home, https://www.epicgames.com/site/epic-games-store-faq",
        "META_QUEST, https://www.meta.com/experiences/beat-saber/2448060205267927/, https://www.meta.com/quest/beat-saber/",
        "META_QUEST, https://www.meta.com/en-gb/experiences/quest/2448060205267927/, https://www.meta.com/experiences/section/23930060933294191/",
        "META_QUEST, https://www.oculus.com/experiences/quest/2448060205267927/, https://www.oculus.com/experiences/rift/1304877726278670/",
        "GOOGLE_PLAY, https://play.google.com/store/apps/details?id=com.supercell.clashofclans, https://play.google.com/store/apps/dev?id=5700313618786177705",
        "GOG, https://www.gog.com/de/game/the_witcher_3_wild_hunt, https://www.gog.com/dreamlist/game/hades-ii",
        "GOG, https://gog.com/game/the_witcher_3_wild_hunt, https://www.gog.com/en/games",
    })
    void aSharedHostIsTheStoreOnlyOnItsProductPagesAndAnotherPageDoesNotHideOne(GameStore store, String product, String other) {
        CatalogItem game = new CatalogItem(new ExternalRef("fake", "1"), MediaType.GAME, "Jogo", null, null, null, null, null,
            null, null, null, null, null, null, null, null, false, null, List.of());

        assertThat(GameStore.of(product)).contains(store);
        assertThat(GameStore.of(other)).isEmpty();
        assertThat(CatalogSanitizer.item(game.withGameDetails(List.of(new StoreLink(store, other), new StoreLink(store, product)),
            TimeToBeat.NONE)).stores()).containsExactly(new StoreLink(store, product));
    }
}
