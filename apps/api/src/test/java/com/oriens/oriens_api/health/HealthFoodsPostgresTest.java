package com.oriens.oriens_api.health;

import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.health.application.FoodCatalogLoad;
import com.oriens.oriens_api.health.application.FoodCatalogLoad.Item;
import com.oriens.oriens_api.health.application.FoodCatalogProvider;
import com.oriens.oriens_api.health.application.FoodSourceException;
import com.oriens.oriens_api.health.domain.FoodPortion;
import com.oriens.oriens_api.health.domain.FoodUnit;
import com.oriens.oriens_api.health.domain.Nutrition;
import com.oriens.oriens_api.health.domain.PortionOrigin;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #325: the TACO, the foods an account creates and the search over every source, with Open Food Facts replaced. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-foods-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-foods-project",
    "file.upload-meal-dir=${java.io.tmpdir}/oriens-foods-meals"
})
@AutoConfigureMockMvc
@Import({HealthApi.Setup.class, HealthFoodsPostgresTest.Source.class})
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class HealthFoodsPostgresTest {
    /** Stands for Open Food Facts: each test says what it answers. */
    static class FakeSource implements FoodCatalogProvider {
        volatile Function<String, List<Product>> answer;
        final List<String> asked = java.util.Collections.synchronizedList(new ArrayList<>());

        @Override public List<Product> search(String query) {
            asked.add(query);
            return answer.apply(query);
        }
    }

    @TestConfiguration
    static class Source {
        @Bean FakeSource foodSource() { return new FakeSource(); }
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired FakeSource source;
    @Autowired FoodCatalogLoad load;
    @Autowired @Qualifier("tacoCatalog") ApplicationRunner startup;
    private Account owner;
    /** Words that no other test uses: the answers are kept in memory for an hour. */
    private String unique;

    @BeforeEach
    void setup() {
        today.setDay("2026-12-25");
        owner = api.account();
        unique = "x" + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + "x";
        source.answer = query -> List.of();
        source.asked.clear();
        db.execute("truncate health_food_open_food_facts cascade");
    }

    @Test
    void startingAgainNeitherDuplicatesNorChangesTheFoods() throws Exception {
        String before = taco();
        assertThat(db.queryForObject("select count(*) from health_food_catalog", Long.class)).isEqualTo(592);
        startup.run(null);
        startup.run(null);
        assertThat(taco()).isEqualTo(before);
    }

    @Test
    void aLoadRepairsWhatChangedAndKeepsTheIds() throws Exception {
        String before = taco();
        db.update("update health_food_catalog set name='Outro', kcal=1, fiber_g=null, portions='[]' where source_id=3");
        startup.run(null);
        assertThat(taco()).isEqualTo(before);
    }

    @Test
    void onlyTheRowsThatChangedAreWrittenAndABrokenLoadChangesNothing() {
        Nutrition nutrition = new Nutrition(BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, null);
        Item item = new Item(9001, "Teste", null, "Grupo", nutrition, List.of(new FoodPortion("1 porção", BigDecimal.TEN, PortionOrigin.ORIENS)));
        try {
            assertThat(load.load(List.of(item))).isEqualTo(1);
            assertThat(load.load(List.of(item))).isZero();
            Item renamed = new Item(9001, "Novo", null, "Grupo", nutrition, List.of()), broken = new Item(9002, "x".repeat(121), null, "Grupo", nutrition, List.of());
            assertThatThrownBy(() -> load.load(List.of(renamed, broken))).isInstanceOf(DataIntegrityViolationException.class);
            assertThat(db.queryForObject("select name from health_food_catalog where source_id=9001", String.class)).isEqualTo("Teste");
        } finally {
            db.update("delete from health_food_catalog where source_id > 9000");
        }
    }

    @Test
    void theSearchBringsTheirOwnThenTheTacoThenOpenFoodFacts() throws Exception {
        JsonNode mine = api.food(owner, "Zzz arroz da casa");
        api.create(MEALS, meal("Arroz de domingo", item("CUSTOM", mine.path("id").asLong(), "1", "1 unidade")), owner);
        source.answer = query -> List.of(product("7890000000002", "Zebra arroz", "Marca"), product("7890000000001", "Arroz pronto", null));
        JsonNode found = search("arroz");
        assertThat(found.path("meals")).extracting(m -> m.path("name").asString()).containsExactly("Arroz de domingo");
        List<String> sources = new ArrayList<>();
        found.path("foods").forEach(food -> sources.add(food.path("source").asString()));
        assertThat(sources).as("in the order of the sources, whatever the names").isSortedAccordingTo(java.util.Comparator.comparing(List.of("CUSTOM", "TACO", "OPEN_FOOD_FACTS")::indexOf));
        assertThat(sources).startsWith("CUSTOM", "TACO").endsWith("TACO", "OPEN_FOOD_FACTS", "OPEN_FOOD_FACTS");
        assertThat(names(found, "OPEN_FOOD_FACTS")).as("in the order of the source").containsExactly("Zebra arroz", "Arroz pronto");
        assertThat(names(found, "TACO")).as("what starts with the word comes first").startsWith("Arroz carreteiro", "Arroz, integral, cozido").contains("Bolinho de arroz");
        assertThat(found.path("partial").asBoolean()).isFalse();
        assertThat(found.path("notice").isNull()).isTrue();
    }

    @Test
    void eachFoodSaysWhatItsValuesReferToAndWhereItsPortionComesFrom() throws Exception {
        api.food(owner, "Feijão da casa");
        source.answer = query -> List.of(new FoodCatalogProvider.Product("7890000000003", "Feijão em caldo", "Marca", FoodUnit.ML,
            nutrition("50", "3", "8", "0.5", null), new BigDecimal("130.00")));
        JsonNode found = search("feijao");
        JsonNode mine = found.path("foods").get(0), taco = one(search("feijão carioca cozido"), "TACO"), packaged = one(found, "OPEN_FOOD_FACTS");
        assertThat(mine.path("unit").asString() + mine.path("baseAmount") + mine.path("portions")).isEqualTo("PORTION1[{\"name\":\"1 unidade\",\"amount\":1,\"origin\":\"OWN\"}]");
        assertThat(mine.path("nutrition").path("proteinG").isNull()).as("not told is not zero").isTrue();
        assertThat(taco.path("unit").asString() + taco.path("baseAmount") + taco.path("portions")).isEqualTo("G100[{\"name\":\"1 concha média\",\"amount\":120,\"origin\":\"ORIENS\"}]");
        assertThat(taco.path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("76");
        assertThat(one(search("manteiga com sal"), "TACO").path("portions").toString()).isEqualTo("[{\"name\":\"1 porção\",\"amount\":10,\"origin\":\"ANVISA\"}]");
        assertThat(packaged.path("unit").asString() + packaged.path("baseAmount") + packaged.path("portions")).isEqualTo("ML100[{\"name\":\"1 porção\",\"amount\":130.0,\"origin\":\"OPEN_FOOD_FACTS\"}]");
        assertThat(packaged.path("nutrition").path("fiberG").isNull()).isTrue();
        assertThat(found.toString()).as("only data of the products").doesNotContain("image");
    }

    @Test
    void theCreditOfEachSourceComesWithItsFoods() throws Exception {
        source.answer = query -> List.of(product("7890000000004", "Arroz integral", null));
        JsonNode credits = search("arroz integral").path("attributions");
        assertThat(credits).extracting(c -> c.path("source").asString()).containsExactly("TACO", "OPEN_FOOD_FACTS");
        assertThat(credits.get(0).path("title").asString()).contains("TACO", "4ª edição");
        assertThat(credits.get(0).path("author").asString()).contains("UNICAMP");
        assertThat(credits.get(1).path("url").asString()).isEqualTo("https://openfoodfacts.org");
        assertThat(credits.get(1).path("licenseUrl").asString()).isEqualTo("https://opendatacommons.org/licenses/odbl/1-0/");
        api.food(owner, unique);
        source.answer = query -> List.of();
        assertThat(search(unique).path("attributions")).as("their own food needs none").isEmpty();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "arroz branco              | Arroz, tipo 1, cozido",
        "PEITO de frango grelhado  | Frango, peito, sem pele, grelhado",
        "pão francês               | Pão, trigo, francês",
        "pao frances               | Pão, trigo, francês",
        "ovos cozidos              | Ovo, de galinha, inteiro, cozido/10 minutos",
        "macaxeira cozida          | Mandioca, cozida",
        "mexerica                  | Tangerina, Poncã, crua"
    })
    void theUsualNamesFindTheFoodsOfTheTaco(String query, String food) throws Exception {
        assertThat(names(search(query), "TACO")).contains(food);
    }

    @Test
    void withOpenFoodFactsDownTheRestAndWhatWasKeptStillCome() throws Exception {
        api.food(owner, "Arroz cozido da casa");
        source.answer = query -> List.of(product("7890000000005", "Arroz cozido " + unique, "Marca"));
        search("arroz " + unique);
        source.answer = query -> { throw new FoodSourceException("down"); };
        JsonNode found = search("arroz cozido");
        assertThat(found.path("partial").asBoolean()).isTrue();
        assertThat(found.path("notice").asString()).contains("Open Food Facts não respondeu");
        assertThat(names(found, "CUSTOM")).containsExactly("Arroz cozido da casa");
        assertThat(names(found, "TACO")).contains("Arroz, tipo 1, cozido");
        assertThat(names(found, "OPEN_FOOD_FACTS")).as("kept from an earlier search").containsExactly("Arroz cozido " + unique);
    }

    @Test
    void aSlowSourceHoldsTheSearchForTwoSecondsAndNoConnection() throws Exception {
        CountDownLatch slow = new CountDownLatch(1);
        api.food(owner, "Arroz " + unique);
        source.answer = query -> {
            // With every other connection taken, the search has already given its own back.
            var pool = db.getDataSource();
            List<java.sql.Connection> all = new ArrayList<>();
            try {
                int size = pool.unwrap(HikariDataSource.class).getMaximumPoolSize();
                for (int i = 0; i < size; i++) all.add(pool.getConnection());
                slow.await(20, TimeUnit.SECONDS);
            } catch (Exception e) {
                throw new IllegalStateException(e);
            } finally {
                all.forEach(connection -> { try { connection.close(); } catch (java.sql.SQLException ignored) { /* already closed */ } });
            }
            return List.of();
        };
        long start = System.nanoTime();
        JsonNode found;
        var release = java.util.concurrent.CompletableFuture.runAsync(slow::countDown, java.util.concurrent.CompletableFuture.delayedExecutor(2500, TimeUnit.MILLISECONDS));
        found = search("arroz " + unique);
        assertThat(System.nanoTime() - start).isBetween(TimeUnit.MILLISECONDS.toNanos(1900), TimeUnit.SECONDS.toNanos(10));
        release.join();
        assertThat(found.path("partial").asBoolean()).isTrue();
        assertThat(names(found, "CUSTOM")).containsExactly("Arroz " + unique);
    }

    @Test
    void whileThePersonTypesNothingIsAskedOutside() throws Exception {
        JsonNode found = api.ok(get(FOODS).param("q", "arroz").param("external", "false"), null, owner);
        assertThat(names(found, "TACO")).isNotEmpty();
        assertThat(found.path("partial").asBoolean()).as("nothing failed").isFalse();
        assertThat(source.asked).isEmpty();
    }

    @Test
    void aBarcodeAlreadyKeptIsNotAskedAgain() throws Exception {
        String barcode = "78" + String.format("%011d", Math.floorMod(UUID.randomUUID().getMostSignificantBits(), 100_000_000_000L));
        source.answer = query -> List.of(product(barcode, "Biscoito", "Marca"));
        assertThat(names(search(barcode), "OPEN_FOOD_FACTS")).containsExactly("Biscoito");
        assertThat(names(search(barcode), "OPEN_FOOD_FACTS")).containsExactly("Biscoito");
        assertThat(source.asked).containsExactly(barcode);
    }

    @Test
    void aProductSeenAgainIsUpdatedInItsOwnRowAndNeverTouchesTheTaco() throws Exception {
        String taco = taco();
        source.answer = query -> List.of(product("7890000000006", "Arroz antigo", "Marca"));
        long id = one(search("arroz " + unique + "a"), "OPEN_FOOD_FACTS").path("id").asLong();
        source.answer = query -> List.of(new FoodCatalogProvider.Product("7890000000006", "Arroz novo", null, FoodUnit.G, nutrition("200", "1", "2", "3", "4"), null));
        JsonNode again = one(search("arroz " + unique + "b"), "OPEN_FOOD_FACTS");
        assertThat(again.path("id").asLong()).isEqualTo(id);
        assertThat(again.path("name").asString() + again.path("brand") + again.path("portions")).isEqualTo("Arroz novonull[]");
        assertThat(again.path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("200");
        assertThat(db.queryForObject("select count(*) from health_food_open_food_facts", Long.class)).isEqualTo(1);
        assertThat(taco()).isEqualTo(taco);
    }

    /** Overlapping answers in opposite orders, which would deadlock if each wrote in its own. */
    @Test
    void simultaneousSearchesKeepEachProductOnce() throws Exception {
        List<FoodCatalogProvider.Product> products = new ArrayList<>();
        for (int i = 0; i < 20; i++) products.add(product("78900000001" + String.format("%02d", i), "Produto " + i, null));
        source.answer = query -> query.endsWith("0") ? products : products.reversed();
        try (var threads = RequestId.newVirtualThreadExecutor()) {
            var answers = java.util.stream.IntStream.range(0, 8).mapToObj(i -> threads.submit(() -> search(unique + " " + i % 2 + i / 2 * 10))).toList();
            for (var answer : answers) assertThat(answer.get(20, TimeUnit.SECONDS).path("partial").asBoolean()).isFalse();
        }
        assertThat(db.queryForObject("select count(*) from health_food_open_food_facts", Long.class)).isEqualTo(20);
    }

    @Test
    void theWordsOfTheSearchAreOnlyText() throws Exception {
        api.food(owner, "Bolo 100% cacau_" + unique);
        for (String query : List.of("100% " + unique, "cacau_" + unique)) assertThat(names(search(query), "CUSTOM")).as(query).hasSize(1);
        for (String query : List.of("%%" + unique, "' or 1=1 --", "cacauX" + unique, "\\" + unique)) assertThat(search(query).path("foods")).as(query).isEmpty();
        for (String wrong : List.of("", "a", " a ", ",,", "a".repeat(101))) assertThat(api.refusal(get(FOODS).param("q", wrong), null, owner)).isEqualTo("400 INVALID_REQUEST q");
        assertThat(api.refusal(get(FOODS), null, owner)).startsWith("400 INVALID_REQUEST");
    }

    @Test
    void theirOwnFoodsAndMealsNeverShowUpForAnotherAccount() throws Exception {
        String path = CUSTOM_FOODS + "/" + api.food(owner, "Bolo " + unique).path("id").asLong();
        JsonNode mine = api.ok(get(path), null, owner);
        api.create(MEALS, meal("Lanche " + unique, item("CUSTOM", mine.path("id").asLong(), "1", "1 unidade")), owner);
        Account other = api.account();
        JsonNode found = api.ok(get(FOODS).param("q", unique), null, other);
        assertThat(found.path("foods")).isEmpty();
        assertThat(found.path("meals")).isEmpty();
        assertThat(api.ok(get(CUSTOM_FOODS), null, other).path("content")).isEmpty();
        assertThat(api.refusal(get(path), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(path).header("If-Match", match(0)), food("A", "B", "1"), other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path).header("If-Match", match(0)), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.ok(get(path), null, owner)).isEqualTo(mine);
    }

    @Test
    void aFoodIsCreatedListedEditedAndRemoved() throws Exception {
        JsonNode created = api.create(CUSTOM_FOODS, "{\"name\":\" Panqueca \",\"portion\":\" 1 unidade (120 g) \",\"nutrition\":{\"kcal\":210.5,\"proteinG\":8,\"carbsG\":0}}", owner);
        assertThat(created.path("name").asString() + "|" + created.path("portion").asString()).isEqualTo("Panqueca|1 unidade (120 g)");
        assertThat(created.path("nutrition").path("carbsG").decimalValue()).as("zero that was told").isZero();
        assertThat(created.path("nutrition").path("fatG").isNull()).as("never told").isTrue();
        api.food(owner, "Água de coco");
        JsonNode page = api.ok(get(CUSTOM_FOODS).param("size", "1"), null, owner);
        assertThat(page.path("content")).extracting(f -> f.path("name").asString()).as("by name, without accents").containsExactly("Água de coco");
        String path = CUSTOM_FOODS + "/" + created.path("id").asLong();
        JsonNode edited = api.ok(put(path).header("If-Match", match(0)), food("Crepe", "1 disco", "90"), owner);
        assertThat(edited.path("version").asLong()).isEqualTo(1);
        assertThat(edited.path("nutrition").path("proteinG").isNull()).as("an edit is the whole food").isTrue();
        assertThat(names(search("panqueca"), "CUSTOM")).isEmpty();
        assertThat(api.refusal(put(path), food("A", "B", "1"), owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(put(path).header("If-Match", match(0)), food("A", "B", "1"), owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(delete(path).header("If-Match", match(0)), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.send(delete(path).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.refusal(get(path), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(get(CUSTOM_FOODS).param("size", "101"), null, owner)).isEqualTo("400 INVALID_REQUEST page");
    }

    @Test
    void repeatingTheRequestWithTheSameKeyCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString(), body = food("Panqueca", "1 unidade", "210");
        JsonNode first = api.read(api.post(CUSTOM_FOODS, key, body, owner));
        MockHttpServletResponse again = api.post(CUSTOM_FOODS, key, body, owner);
        assertThat(again.getStatus()).isEqualTo(201);
        assertThat(api.read(again)).isEqualTo(first);
        assertThat(api.post(CUSTOM_FOODS, key, food("Outra", "1 unidade", "210"), owner).getStatus()).isEqualTo(409);
        assertThat(api.refusal(post(CUSTOM_FOODS), body, owner)).isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
        assertThat(db.queryForObject("select count(*) from health_food_custom where user_id = ?", Long.class, owner.id())).isEqualTo(1);
    }

    @Test
    void aFoodInASavedMealIsNotRemovedUntilItLeavesTheMeal() throws Exception {
        JsonNode food = api.food(owner, "Molho"), other = api.food(owner, "Pão");
        String path = CUSTOM_FOODS + "/" + food.path("id").asLong(), item = item("CUSTOM", food.path("id").asLong(), "1", "1 unidade");
        JsonNode first = api.create(MEALS, meal("Almoço", item), owner);
        api.create(MEALS, meal("Jantar", item, item), owner);
        MockHttpServletResponse refused = api.send(delete(path).header("If-Match", match(0)), null, owner);
        assertThat(refused.getStatus()).isEqualTo(422);
        assertThat(api.read(refused).path("code").asString()).isEqualTo("FOOD_IN_USE");
        assertThat(api.read(refused).path("detail").asString()).isEqualTo("Este alimento está em “Almoço” e em mais 1 refeição salva. Tire-o de lá antes de excluir.");
        api.ok(put(MEALS + "/" + first.path("id").asLong()).header("If-Match", match(0)), meal("Almoço", item("CUSTOM", other.path("id").asLong(), "1", "1 unidade")), owner);
        assertThat(api.send(delete(path).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(422);
        assertThatThrownBy(() -> db.update("delete from health_food_custom where id = ?", food.path("id").asLong())).as("nor behind the API").isInstanceOf(DataIntegrityViolationException.class);
        db.update("delete from health_saved_meal where user_id = ?", owner.id());
        assertThat(api.send(delete(path).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{'portion':'1','nutrition':{'kcal':1}}                                   | name",
        "{'name':' ','portion':'1','nutrition':{'kcal':1}}                        | name",
        "{'name':'a\\nb','portion':'1','nutrition':{'kcal':1}}                    | name",
        "{'name':'A','nutrition':{'kcal':1}}                                      | portion",
        "{'name':'A','portion':'a\\u0000','nutrition':{'kcal':1}}                 | portion",
        "{'name':'A','portion':'1'}                                               | nutrition",
        "{'name':'A','portion':'1','nutrition':{}}                                | nutrition.kcal",
        "{'name':'A','portion':'1','nutrition':{'kcal':-1}}                       | nutrition.kcal",
        "{'name':'A','portion':'1','nutrition':{'kcal':10000}}                    | nutrition.kcal",
        "{'name':'A','portion':'1','nutrition':{'kcal':1,'fatG':1.25}}            | nutrition.fatG",
        "{'name':'A','portion':'1','nutrition':{'kcal':1,'fiberG':-0.1}}          | nutrition.fiberG"
    })
    void anInvalidFoodIsRefusedWithItsField(String body, String field) throws Exception {
        assertThat(api.refusal(post(CUSTOM_FOODS).header("Idempotency-Key", UUID.randomUUID().toString()), body.replace('\'', '"'), owner)).isEqualTo("400 INVALID_REQUEST " + field);
    }

    @Test
    void theDatabaseAlsoRefusesWhatTheApiRefuses() {
        String product = "insert into health_food_open_food_facts(barcode,name,unit,kcal,protein_g,carbs_g,fat_g,search_text,fetched_at) values(";
        for (String wrong : List.of("'A1','a','G',1,1,1,1", "'1',' ','G',1,1,1,1", "'1','a','PORTION',1,1,1,1", "'1','a','G',null,1,1,1", "'1','a','G',1,1,1,null", "'1','a','G',-1,1,1,1"))
            assertThatThrownBy(() -> db.update(product + wrong + ",'a',now())")).as(wrong).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void whatThePersonSearchesAndWritesNeverReachesTheLog(CapturedOutput output) throws Exception {
        api.food(owner, unique);
        search(unique);
        source.answer = query -> { throw new IllegalStateException(query); };
        search("falha " + unique);
        api.send(get(FOODS).param("q", unique.repeat(9)), null, owner);
        api.send(post(CUSTOM_FOODS).header("Idempotency-Key", UUID.randomUUID().toString()), "{\"name\":\"" + unique, owner);
        assertThat(output).contains("The external food search failed").doesNotContain(unique);
    }

    private JsonNode search(String query) throws Exception { return api.ok(get(FOODS).param("q", query), null, owner); }

    private static List<String> names(JsonNode found, String source) {
        List<String> names = new ArrayList<>();
        found.path("foods").forEach(food -> { if (food.path("source").asString().equals(source)) names.add(food.path("name").asString()); });
        return names;
    }

    private static JsonNode one(JsonNode found, String source) {
        for (JsonNode food : found.path("foods")) if (food.path("source").asString().equals(source)) return food;
        throw new AssertionError("No food of " + source);
    }

    private String taco() {
        return db.queryForObject("select string_agg(f::text, '|' order by f.id) from health_food_catalog f", String.class);
    }

    private static FoodCatalogProvider.Product product(String barcode, String name, String brand) {
        return new FoodCatalogProvider.Product(barcode, name, brand, FoodUnit.G, nutrition("100", "1", "2", "3", null), new BigDecimal("30"));
    }

    private static Nutrition nutrition(String kcal, String protein, String carbs, String fat, String fiber) {
        return new Nutrition(new BigDecimal(kcal), new BigDecimal(protein), new BigDecimal(carbs), new BigDecimal(fat), fiber == null ? null : new BigDecimal(fiber));
    }
}
