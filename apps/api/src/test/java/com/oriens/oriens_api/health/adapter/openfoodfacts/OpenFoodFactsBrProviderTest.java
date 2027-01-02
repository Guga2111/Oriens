package com.oriens.oriens_api.health.adapter.openfoodfacts;

import com.oriens.oriens_api.health.application.FoodCatalogProvider.Product;
import com.oriens.oriens_api.health.application.FoodSourceException;
import com.oriens.oriens_api.health.domain.FoodUnit;
import com.oriens.oriens_api.health.domain.Nutrition;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.SocketTimeoutException;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Task #325: the adapter against a recorded answer (fixtures/openfoodfacts, ODbL), never the network. */
class OpenFoodFactsBrProviderTest {
    private static final String SEARCH = "https://search.openfoodfacts.org/search";
    private final AtomicLong now = new AtomicLong();
    private MockRestServiceServer server;
    private OpenFoodFactsBrProvider provider;

    @BeforeEach
    void setup() {
        RestClient.Builder builder = OpenFoodFactsConfiguration.client("");
        server = MockRestServiceServer.bindTo(builder).build();
        provider = provider(builder);
    }

    @Test
    void theProductsComeInTheOrderOfTheSourceAndTheIncompleteOneIsLeftOut() {
        server.expect(requestTo(SEARCH)).andExpect(method(HttpMethod.POST)).andExpect(header("User-Agent", "Oriens/1.0"))
            .andRespond(withSuccess(new ClassPathResource("fixtures/openfoodfacts/search-iogurte-grego.json"), APPLICATION_JSON));
        List<Product> found = provider.search("iogurte grego");
        server.verify();
        assertThat(found).as("the last one has no nutrients").extracting(Product::barcode).containsExactly("7891999009739", "7891999009722", "7891000360583");
        assertThat(found.getLast()).isEqualTo(new Product("7891000360583", "Iogurte Grego Tradicional", "nestle", FoodUnit.G,
            new Nutrition(new BigDecimal("121.1"), new BigDecimal("5.1"), new BigDecimal("14.4"), new BigDecimal("4.8"), null), new BigDecimal("90.00")));
    }

    @Test
    void onlyTheWordsAreSentInTheBodyAndNeverAnOperator() {
        server.expect(requestTo(SEARCH))
            .andExpect(jsonPath("$.q").value("countries:\"en:brazil\" AND (pão or code francês 50)"))
            .andExpect(jsonPath("$.langs[0]").value("pt"))
            .andExpect(jsonPath("$.length()").value(4))
            .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("image"))))
            .andRespond(withSuccess("{\"hits\":[]}", APPLICATION_JSON));
        assertThat(provider.search("Pão\") OR code:* (francês~ 50%")).isEmpty();
        server.verify();
    }

    @Test
    void aSearchWithoutWordsAsksNothing() {
        assertThat(provider.search("*:* ()".replaceAll("\\w", ""))).isEmpty();
        server.verify();
    }

    @Test
    void theContactGoesOnlyWhenTheOperatorSetsOne() {
        RestClient.Builder builder = OpenFoodFactsConfiguration.client(" https://example.invalid/contato ");
        MockRestServiceServer other = MockRestServiceServer.bindTo(builder).build();
        other.expect(header("User-Agent", "Oriens/1.0 (https://example.invalid/contato)")).andRespond(withSuccess("{\"hits\":[]}", APPLICATION_JSON));
        provider(builder).search("arroz");
        other.verify();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "null", "[]", "{}", "{\"hits\":null}", "{\"hits\":{}}", "{\"hits\":[", "<html></html>", "{\"errors\":[{\"title\":\"QueryCheckError\"}]}",
        "{\"hits\":[],\"timed_out\":true}"})
    void anIncompleteAnswerIsAFailure(String body) {
        failsWith(withSuccess(body, APPLICATION_JSON));
    }

    @ParameterizedTest
    @ValueSource(ints = {204, 302, 400, 403, 404, 429, 500, 503})
    void anyOtherStatusIsAFailure(int status) {
        failsWith(withStatus(HttpStatus.valueOf(status)).body("{\"hits\":[]}").contentType(APPLICATION_JSON));
    }

    @Test
    void aTimeoutIsAFailure() {
        failsWith(withException(new SocketTimeoutException("segredo")));
    }

    @Test
    void anAnswerOverTheLimitIsAFailure() {
        failsWith(withSuccess("{\"hits\":[]}" + " ".repeat(OpenFoodFactsBrProvider.MAX_BYTES), APPLICATION_JSON));
    }

    /** The message may reach the log, so neither the words nor what the source wrote can be in it. */
    private void failsWith(ResponseCreator answer) {
        server.expect(requestTo(SEARCH)).andRespond(answer);
        assertThatThrownBy(() -> provider.search("segredo")).isInstanceOf(FoodSourceException.class).hasNoCause()
            .message().startsWith("Open Food Facts ").doesNotContain("segredo", "html", "QueryCheck");
    }

    @Test
    void afterAFailureNothingIsAskedForAMinute() {
        server.expect(ExpectedCount.once(), requestTo(SEARCH)).andRespond(withServerError());
        server.expect(ExpectedCount.once(), requestTo(SEARCH)).andRespond(withSuccess("{\"hits\":[]}", APPLICATION_JSON));
        assertThatThrownBy(() -> provider.search("arroz")).hasMessageContaining("500");
        now.addAndGet(OpenFoodFactsLimit.MINUTE - 1);
        assertThatThrownBy(() -> provider.search("arroz")).isInstanceOf(FoodSourceException.class).hasMessageContaining("less than a minute");
        now.addAndGet(1);
        assertThat(provider.search("arroz")).isEmpty();
        server.verify();
    }

    @Test
    void theEleventhCallInAMinuteIsRefusedHere() {
        server.expect(ExpectedCount.times(11), requestTo(SEARCH)).andRespond(withSuccess("{\"hits\":[]}", APPLICATION_JSON));
        for (int i = 0; i < 10; i++, now.addAndGet(1)) provider.search("arroz");
        assertThatThrownBy(() -> provider.search("arroz")).isInstanceOf(FoodSourceException.class).hasMessageContaining("limit");
        now.set(OpenFoodFactsLimit.MINUTE);
        provider.search("arroz");
        server.verify();
    }

    /** Over the real client: another address, even of the same machine, is never called. */
    @Test
    void aRedirectIsNotFollowed() throws Exception {
        HttpServer local = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        AtomicInteger followed = new AtomicInteger();
        local.createContext("/search", exchange -> {
            exchange.getResponseHeaders().add("Location", "/other");
            exchange.sendResponseHeaders(307, -1);
            exchange.close();
        });
        local.createContext("/other", exchange -> { followed.incrementAndGet(); exchange.sendResponseHeaders(200, -1); exchange.close(); });
        local.start();
        try {
            RestClient.Builder builder = OpenFoodFactsConfiguration.client("").baseUrl("http://127.0.0.1:" + local.getAddress().getPort());
            assertThatThrownBy(() -> provider(builder).search("arroz")).isInstanceOf(FoodSourceException.class).hasMessageContaining("307");
            assertThat(followed).hasValue(0);
        } finally {
            local.stop(0);
        }
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "'code':'789'                                          | no barcode",
        "'code':'78910003605A3'                                | no barcode",
        "'code':7891000360583                                  | a number loses the leading zeros",
        "'product_name':' \\u0000 '                            | no name",
        "'nutriments':null                                     | no nutrients",
        "'nutriments':{'energy-kcal_100g':59,'carbohydrates_100g':4.7,'proteins_100g':3.3} | no fat, as in a real one",
        "'nutriments':{'energy-kcal_100g':'59','fat_100g':1,'carbohydrates_100g':4.7,'proteins_100g':3.3} | a text is no number",
        "'nutriments':{'energy-kcal_100g':3374,'fat_100g':0,'carbohydrates_100g':1.6,'proteins_100g':92} | kilojoules as calories, as in a real one",
        "'nutriments':{'energy-kcal_100g':59,'fat_100g':-1,'carbohydrates_100g':4.7,'proteins_100g':3.3} | negative",
        "'nutriments':{'energy-kcal_100g':59,'fat_100g':101,'carbohydrates_100g':4.7,'proteins_100g':3.3} | more than the whole"
    })
    void aProductWithoutWhatItTakesIsLeftOut(String field, String why) {
        assertThat(one(field)).as(why).isEmpty();
    }

    @Test
    void anAbsentFibreStaysAbsentAndAnImpossibleOneToo() {
        assertThat(one("").getFirst().nutrition().fiberG()).isNull();
        assertThat(one("'nutriments':{'energy-kcal_100g':59,'fat_100g':1,'carbohydrates_100g':4.7,'proteins_100g':3.3,'fiber_100g':0}").getFirst().nutrition().fiberG()).isZero();
        assertThat(one("'nutriments':{'energy-kcal_100g':59,'fat_100g':1,'carbohydrates_100g':4.7,'proteins_100g':3.3,'fiber_100g':500}").getFirst().nutrition().fiberG()).isNull();
    }

    /** Grams never become millilitres, nor the other way round. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "'nutrition_data_per':'100g','serving_quantity':30,'serving_quantity_unit':'g'                                     | G  | 30.00",
        "'nutrition_data_per':'100ml','serving_quantity':200,'serving_quantity_unit':'ml'                                  | ML | 200.00",
        "'nutrition_data_per':'100g','serving_quantity':200,'serving_quantity_unit':'ml'                                   | ML | 200.00",
        "'nutrition_data_per':'100g','product_quantity_unit':'ml','serving_quantity':200,'serving_quantity_unit':'g'       | ML |",
        "'serving_quantity':30                                                                                             | G  |",
        "'serving_quantity':0,'serving_quantity_unit':'g'                                                                  | G  |",
        "'serving_quantity':1e30,'serving_quantity_unit':'g'                                                               | G  |"
    })
    void theServingIsKeptOnlyInTheUnitOfTheProduct(String fields, FoodUnit unit, BigDecimal serving) {
        Product product = one(fields).getFirst();
        assertThat(product.unit()).isEqualTo(unit);
        assertThat(product.servingAmount()).isEqualTo(serving);
    }

    @Test
    void theTextsOfTheSourceAreCleanedAndCut() {
        Product product = one("'product_name_pt':'  Leite\\n\\u200bcom\\ud800 " + "ç".repeat(300) + "','brands':['pt:Marca boa','xx:outra']").getFirst();
        assertThat(product.name()).startsWith("Leite com çç").hasSize(200);
        assertThat(product.brand()).isEqualTo("Marca boa");
        assertThat(one("'brands':'xx: '").getFirst().brand()).isNull();
        assertThat(one("'product_name_pt':''").getFirst().name()).as("the name in another language").isEqualTo("Milk");
    }

    /** One product with an absurd number does not take the others down. */
    @ParameterizedTest
    @ValueSource(strings = {"1e400", "-1e400", "1e999999999", "NINES"})
    void anEndlessNumberLosesOnlyItsProduct(String number) {
        String value = number.replace("NINES", "9".repeat(900));
        respond("{\"hits\":[" + hit("'code':'78910000','nutriments':{'energy-kcal_100g':" + value + ",'fat_100g':1,'carbohydrates_100g':4.7,'proteins_100g':3.3}") + ","
            + hit("'serving_quantity_unit':'g','serving_quantity':" + value) + "]}");
        assertThat(provider.search("leite")).singleElement().extracting(Product::barcode, Product::servingAmount).containsExactly("7891000360583", null);
    }

    @Test
    void aRepeatedBarcodeIsKeptOnce() {
        respond("{\"hits\":[" + hit("") + "," + hit("'product_name':'Other'") + "]}");
        assertThat(provider.search("leite")).extracting(Product::name).containsExactly("Milk");
    }

    /** A complete product with these fields changed; the last of two equal fields counts. */
    private List<Product> one(String fields) {
        setup();
        respond("{\"hits\":[" + hit(fields) + "]}");
        return provider.search("leite");
    }

    private void respond(String body) {
        server.expect(requestTo(SEARCH)).andRespond(withSuccess(body, APPLICATION_JSON));
    }

    private static String hit(String fields) {
        String base = "'code':'7891000360583','product_name':'Milk','nutriments':{'energy-kcal_100g':59,'fat_100g':1,'carbohydrates_100g':4.7,'proteins_100g':3.3}";
        return ("{" + base + (fields.isEmpty() ? "" : "," + fields) + "}").replace('\'', '"');
    }

    private OpenFoodFactsBrProvider provider(RestClient.Builder builder) {
        return new OpenFoodFactsBrProvider(builder.build(), new OpenFoodFactsLimit(now::get));
    }
}
