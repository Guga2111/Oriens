package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.health.application.MealPhotoFiles;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.math.RoundingMode;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #325: the meals an account saves and their private photo, over the HTTP API and the real disk. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=off",
    "file.upload-dir=${java.io.tmpdir}/oriens-meals-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-meals-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class HealthSavedMealsPostgresTest {
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1};
    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 2};
    private static final byte[] WEBP = {'R', 'I', 'F', 'F', 1, 0, 0, 0, 'W', 'E', 'B', 'P', 3};
    private static final int CHICKEN = 410, RICE = 3, BEANS = 561, EGG = 488, OIL = 260;
    @TempDir static Path disk;

    @DynamicPropertySource
    static void uploads(DynamicPropertyRegistry properties) {
        properties.add("file.upload-meal-dir", () -> disk.resolve("photos").toString());
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired MealPhotoFiles files;
    @Autowired EntityManagerFactory factory;
    private Account owner;
    private int days;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        for (Path file : photos()) Files.delete(file);
        db.update("delete from health_meal_photo");
    }

    /** The example of the task: 239 kcal of chicken and 128 kcal of rice are 367 kcal, and no photo is needed. */
    @Test
    void theLunchBoxOfTheSpecHas367Calories() throws Exception {
        JsonNode meal = api.create(MEALS, meal(" Marmita de frango ", taco(CHICKEN, "150", null), taco(RICE, "100", null)), owner);
        assertThat(meal.path("name").asString()).isEqualTo("Marmita de frango");
        assertThat(meal.path("photo").isNull()).isTrue();
        assertThat(meal.path("items")).extracting(i -> i.path("name").asString() + " " + rounded(i.path("nutrition").path("kcal")))
            .containsExactly("Frango, peito, sem pele, grelhado 239", "Arroz, tipo 1, cozido 128");
        assertThat(rounded(meal.path("nutrition").path("kcal"))).isEqualTo(367);
        assertThat(meal.path("nutrition").path("proteinG").decimalValue()).as("48 + 2.5").isEqualByComparingTo("50.5");
        assertThat(meal.path("nutrition").path("carbsG").decimalValue()).isEqualByComparingTo("28.1");
        assertThat(meal.path("nutrition").path("fatG").decimalValue()).as("3.8 + 0.2").isEqualByComparingTo("4.0");
        assertThat(meal.path("missing")).isEmpty();
        assertThat(meal.path("attributions")).extracting(a -> a.path("source").asString()).containsExactly("TACO");
        assertThat(same(read(meal))).isEqualTo(same(meal));
    }

    @Test
    void aPortionCountsWithItsGramsAndWhatIsUnknownIsNamed() throws Exception {
        JsonNode sauce = api.food(owner, "Molho");
        JsonNode meal = api.create(MEALS, meal("Almoço", taco(BEANS, "1.5", "1 concha média"), item("CUSTOM", id(sauce), "2", "1 unidade")), owner);
        JsonNode beans = meal.path("items").get(0), own = meal.path("items").get(1);
        assertThat(beans.path("portion").asString() + beans.path("portionAmount").asInt()).isEqualTo("1 concha média120");
        assertThat(beans.path("nutrition").path("kcal").decimalValue()).as("76 in 100 g, 180 g").isEqualByComparingTo("136.8");
        assertThat(own.path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("200");
        assertThat(meal.path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("336.8");
        assertThat(meal.path("nutrition").path("proteinG").decimalValue()).as("what is known").isEqualTo(beans.path("nutrition").path("proteinG").decimalValue());
        assertThat(meal.path("missing")).extracting(JsonNode::asString).containsExactly("PROTEIN", "CARBS", "FAT", "FIBER");
    }

    @Test
    void theMealFollowsTheFoodOfThePerson() throws Exception {
        JsonNode food = api.food(owner, "Pão");
        JsonNode meal = api.create(MEALS, meal("Café", item("CUSTOM", id(food), "2", "1 unidade")), owner);
        api.ok(put(CUSTOM_FOODS + "/" + id(food)).header("If-Match", match(0)), food("Pão integral", "1 fatia", "80"), owner);
        JsonNode item = read(meal).path("items").get(0);
        assertThat(item.path("name").asString() + "|" + item.path("portion").asString()).isEqualTo("Pão integral|1 fatia");
        assertThat(read(meal).path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("160");
    }

    /** The portion that the meal keeps may leave the food, and then an edit has to choose one of those that are there. */
    @Test
    void eachFoodBringsThePortionsItHasNow() throws Exception {
        JsonNode meal = api.create(MEALS, meal("Almoço", taco(BEANS, "2", "1 concha média"), taco(RICE, "100", null)), owner);
        String portions = db.queryForObject("select portions::text from health_food_catalog where id = ?", String.class, meal.path("items").get(0).path("foodId").asLong());
        assertThat(meal.path("items").get(0).path("portions").toString()).isEqualTo("[{\"name\":\"1 concha média\",\"amount\":120,\"origin\":\"ORIENS\"}]");

        // From the spoon to grams, calculated from the base: 76 kcal in 100 g, 62.5 g.
        JsonNode grams = api.ok(put(path(meal)).header("If-Match", match(0)), meal("Almoço", taco(BEANS, "62.5", null)), owner).path("items").get(0);
        assertThat(grams.path("portion").isNull()).isTrue();
        assertThat(grams.path("nutrition").path("kcal").decimalValue()).isEqualByComparingTo("47.5");
        assertThat(grams.path("portions")).as("and back").hasSize(1);

        JsonNode spoon = api.create(MEALS, meal("Jantar", taco(BEANS, "2", "1 concha média")), owner);
        try {
            db.update("update health_food_catalog set portions = '[]' where id = ?", meal.path("items").get(0).path("foodId").asLong());
            JsonNode kept = read(spoon).path("items").get(0);
            assertThat(kept.path("portion").asString() + kept.path("quantity").asInt()).isEqualTo("1 concha média2");
            assertThat(kept.path("portions")).isEmpty();
            assertThat(kept.path("nutrition").path("kcal").decimalValue()).as("its grams stay").isEqualByComparingTo("182.4");
            assertThat(api.refusal(put(path(spoon)).header("If-Match", match(0)), meal("Jantar", taco(BEANS, "2", "1 concha média")), owner)).isEqualTo("400 INVALID_REQUEST items[0].portion");
        } finally {
            db.update("update health_food_catalog set portions = ?::jsonb where id = ?", portions, meal.path("items").get(0).path("foodId").asLong());
        }
    }

    /** Half a portion of 2.1 kcal and 4.3 g falls exactly between two values. */
    @Test
    void anotherQuantityCalculatedFromTheBaseIsWhatIsSaved() throws Exception {
        String food = "{\"name\":\"Bala\",\"portion\":\"1 unidade\",\"nutrition\":{\"kcal\":2.1,\"proteinG\":4.3}}";
        long candy = id(api.create(CUSTOM_FOODS, food, owner));
        JsonNode meal = api.create(MEALS, meal("Doce", item("CUSTOM", candy, "3", "1 unidade"), taco(BEANS, "1", "1 concha média")), owner);
        JsonNode item = meal.path("items").get(0), beans = meal.path("items").get(1);
        assertThat(item.path("baseAmount").asInt() + " " + item.path("baseNutrition").path("kcal") + " " + item.path("baseNutrition").path("carbsG")).isEqualTo("1 2.1 null");
        assertThat(beans.path("baseAmount").asInt() + " " + beans.path("baseNutrition").path("kcal").asInt()).isEqualTo("100 76");

        JsonNode saved = api.ok(put(path(meal)).header("If-Match", match(0)), meal("Doce", item("CUSTOM", candy, "0.5", "1 unidade"), taco(BEANS, "0.25", "1 concha média")), owner);
        for (int i = 0; i < 2; i++) for (String nutrient : List.of("kcal", "proteinG")) {
            JsonNode before = meal.path("items").get(i), now = saved.path("items").get(i);
            BigDecimal preview = before.path("baseNutrition").path(nutrient).decimalValue().multiply(now.path("quantity").decimalValue())
                .multiply(before.path("portionAmount").decimalValue()).divide(before.path("baseAmount").decimalValue(), 1, RoundingMode.HALF_UP);
            assertThat(now.path("nutrition").path(nutrient).decimalValue()).as(nutrient + " of " + i).isEqualByComparingTo(preview);
        }
        assertThat(saved.path("items").get(0).path("nutrition").path("kcal").decimalValue()).as("1.05").isEqualByComparingTo("1.1");
        assertThat(saved.path("items").get(0).path("nutrition").path("proteinG").decimalValue()).as("2.15").isEqualByComparingTo("2.2");
        assertThat(saved.path("missing")).extracting(JsonNode::asString).containsExactly("CARBS", "FAT", "FIBER");

        api.ok(put(CUSTOM_FOODS + "/" + candy).header("If-Match", match(0)), food("Bala", "1 unidade", "9"), owner);
        assertThat(read(meal).path("items").get(0).path("baseNutrition").path("kcal").decimalValue()).as("the food as it is now").isEqualByComparingTo("9");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{'name':'A'}                                                                                   | 400 INVALID_REQUEST items",
        "{'name':'A','items':[]}                                                                        | 400 INVALID_REQUEST items",
        "{'name':'A','items':[null]}                                                                    | 400 INVALID_REQUEST items[0]",
        "{'items':[{'source':'TACO','foodId':RICE,'quantity':1}]}                                       | 400 INVALID_REQUEST name",
        "{'name':' ','items':[{'source':'TACO','foodId':RICE,'quantity':1}]}                            | 400 INVALID_REQUEST name",
        "{'name':'A','items':[{'foodId':RICE,'quantity':1}]}                                            | 400 INVALID_REQUEST items[0].source",
        "{'name':'A','items':[{'source':'TACO','quantity':1}]}                                          | 400 INVALID_REQUEST items[0].foodId",
        "{'name':'A','items':[{'source':'TACO','foodId':RICE}]}                                         | 400 INVALID_REQUEST items[0].quantity",
        "{'name':'A','items':[{'source':'TACO','foodId':RICE,'quantity':0}]}                            | 400 INVALID_REQUEST items[0].quantity",
        "{'name':'A','items':[{'source':'TACO','foodId':RICE,'quantity':-1}]}                           | 400 INVALID_REQUEST items[0].quantity",
        "{'name':'A','items':[{'source':'TACO','foodId':RICE,'quantity':1.001}]}                        | 400 INVALID_REQUEST items[0].quantity",
        "{'name':'A','items':[{'source':'TACO','foodId':RICE,'quantity':1,'portion':'1 balde'}]}        | 400 INVALID_REQUEST items[0].portion",
        "{'name':'A','items':[{'source':'CUSTOM','foodId':OWN,'quantity':1}]}                           | 400 INVALID_REQUEST items[0].portion",
        "{'name':'A','items':[{'source':'TACO','foodId':999999999,'quantity':1}]}                       | 404 NOT_FOUND",
        "{'name':'A','items':[{'source':'OPEN_FOOD_FACTS','foodId':999999999,'quantity':1}]}            | 404 NOT_FOUND",
        "{'name':'A','photo':'x','items':[{'source':'TACO','foodId':RICE,'quantity':1}]}                | 400 INVALID_REQUEST"
    })
    void anInvalidMealIsRefusedAndNothingIsSaved(String body, String refusal) throws Exception {
        String sent = body.replace('\'', '"').replace("RICE", "" + tacoId(RICE)).replace("OWN", "" + id(api.food(owner, "Pão")));
        assertThat(api.refusal(post(MEALS).header("Idempotency-Key", UUID.randomUUID().toString()), sent, owner)).startsWith(refusal);
        assertThat(count()).isZero();
    }

    @Test
    void aMealHasUpToFortyFoods() throws Exception {
        String[] items = Collections.nCopies(41, taco(RICE, "1", null)).toArray(String[]::new);
        assertThat(api.refusal(post(MEALS).header("Idempotency-Key", UUID.randomUUID().toString()), meal("A", items), owner)).isEqualTo("400 INVALID_REQUEST items");
        assertThat(api.create(MEALS, meal("A", Arrays.copyOf(items, 40)), owner).path("items")).hasSize(40);
    }

    @Test
    void anEditReplacesTheFoodsAndKeepsThePhoto() throws Exception {
        JsonNode meal = withPhoto(lunch(), PNG);
        JsonNode edited = api.ok(put(path(meal)).header("If-Match", match(1)), meal("Ovos", taco(EGG, "2", "1 unidade")), owner);
        long version = edited.path("version").asLong();
        assertThat(version).isGreaterThan(1);
        assertThat(edited.path("name").asString()).isEqualTo("Ovos");
        assertThat(edited.path("items")).hasSize(1);
        assertThat(edited.path("items").get(0).path("portionAmount").decimalValue()).isEqualByComparingTo("50");
        assertThat(photo(edited)).isEqualTo(photo(meal));
        JsonNode onlyFoods = api.ok(put(path(meal)).header("If-Match", match(version)), meal("Ovos", taco(EGG, "3", "1 unidade")), owner);
        assertThat(onlyFoods.path("version").asLong()).as("the foods alone also change the version").isGreaterThan(version);
        assertThat(api.refusal(put(path(meal)).header("If-Match", match(onlyFoods.path("version").asLong())), meal("Nada"), owner)).isEqualTo("400 INVALID_REQUEST items");
        assertThat(same(read(meal))).isEqualTo(same(onlyFoods));
    }

    @Test
    void aStaleOrMissingVersionIsRefused() throws Exception {
        JsonNode meal = withPhoto(lunch(), PNG);
        String path = path(meal), body = meal("Outra", taco(RICE, "1", null));
        for (var attempt : List.of(put(path), delete(path), delete(path + "/photo"))) assertThat(api.refusal(attempt, body, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        for (var attempt : List.of(put(path), delete(path), delete(path + "/photo")))
            assertThat(api.refusal(attempt.header("If-Match", match(0)), body, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(upload(meal, null, "a.png", PNG), null, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(upload(meal, 0L, "a.png", PNG), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(same(read(meal))).isEqualTo(same(meal));
        assertThat(photos()).as("a refused upload leaves no file").hasSize(1);
        assertThat(registered()).as("nor a record").hasSize(1);
    }

    @Test
    void repeatingTheRequestWithTheSameKeyCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString(), body = meal("Marmita", taco(RICE, "100", null));
        JsonNode first = api.read(api.post(MEALS, key, body, owner));
        assertThat(same(api.read(api.post(MEALS, key, body, owner)))).isEqualTo(same(first));
        assertThat(together(6, i -> api.post(MEALS, key, body, owner).getStatus())).containsOnly(201);
        assertThat(count()).isEqualTo(1);
        assertThat(api.post(MEALS, key, meal("Outra", taco(RICE, "100", null)), owner).getStatus()).isEqualTo(409);
        assertThat(api.refusal(post(MEALS), body, owner)).isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
        assertThat(api.send(delete(path(first)).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.post(MEALS, key, body, owner).getStatus()).as("already deleted").isEqualTo(410);
    }

    @Test
    void theMealFoodAndPhotoOfAnotherAccountAreNotFound() throws Exception {
        JsonNode theirs = withPhoto(lunch(), PNG);
        long food = id(api.food(owner, "Molho"));
        Account other = api.account();
        String path = path(theirs), version = match(1), body = meal("Minha", taco(RICE, "1", null)), stolen = meal("Minha", item("CUSTOM", food, "1", "1 unidade"));
        assertThat(api.refusal(get(path), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(path).header("If-Match", version), body, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path).header("If-Match", version), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path + "/photo").header("If-Match", version), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(upload(theirs, 1L, "a.png", PNG), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(MEALS).header("Idempotency-Key", UUID.randomUUID().toString()), stolen, other)).as("as a link").isEqualTo("404 NOT_FOUND");
        JsonNode mine = api.create(MEALS, body, other);
        assertThat(api.refusal(put(path(mine)).header("If-Match", match(0)), stolen, other)).as("as a link in an edit").isEqualTo("404 NOT_FOUND");
        assertThat(api.ok(get(MEALS), null, other).path("content")).extracting(m -> m.path("name").asString()).containsExactly("Minha");
        assertThatThrownBy(() -> db.update("update health_saved_meal_item set taco_food_id=null, custom_food_id=?, portion_name='1', portion_amount=1 where meal_id=?", food, id(mine)))
            .as("nor behind the API").isInstanceOf(DataIntegrityViolationException.class);

        String link = "/api/v1" + theirs.path("photo").path("url").asString();
        assertThat(api.refusal(get(link.replace("owner=" + owner.id(), "owner=" + other.id())), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(get(link.replaceAll("\\?.*", "")), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(same(read(theirs))).isEqualTo(same(theirs));
        assertThat(photos()).hasSize(1);
    }

    @Test
    void thePhotoIsPutReplacedAndRemoved() throws Exception {
        JsonNode first = withPhoto(lunch(), JPG);
        assertThat(first.path("photo").path("contentType").asString()).isEqualTo("image/jpeg");
        assertThat(content(first).getContentAsByteArray()).isEqualTo(JPG);
        JsonNode second = withPhoto(first, WEBP);
        assertThat(photo(second)).isNotEqualTo(photo(first));
        assertThat(names(photos())).containsExactly(photo(second));
        assertThat(content(first).getStatus()).as("the old link").isEqualTo(404);
        JsonNode removed = api.ok(delete(path(second) + "/photo").header("If-Match", match(2)), null, owner);
        assertThat(removed.path("photo").isNull()).isTrue();
        assertThat(photos()).isEmpty();
        assertThat(api.refusal(delete(path(second) + "/photo").header("If-Match", match(3)), null, owner)).as("nothing to remove").isEqualTo("404 NOT_FOUND");
        JsonNode again = withPhoto(removed, PNG);
        assertThat(api.send(delete(path(again)).header("If-Match", match(4)), null, owner).getStatus()).isEqualTo(204);
        assertThat(photos()).as("the meal takes its photo along").isEmpty();
    }

    @Test
    void anInvalidOrOversizedPhotoIsRefusedAndKeepsTheCurrentOne() throws Exception {
        JsonNode meal = withPhoto(lunch(), PNG);
        byte[] limit = Arrays.copyOf(PNG, 2 * 1024 * 1024);
        Object[][] attempts = {{"a.png", "<html></html>".getBytes()}, {"a.svg", "<svg/>".getBytes()}, {"a.gif", "GIF89a\u0001".getBytes()}, {"a.webp", PNG},
            {"a", PNG}, {"a.png", new byte[0]}, {"a.png", Arrays.copyOf(PNG, limit.length + 1)}};
        for (Object[] attempt : attempts)
            assertThat(api.refusal(upload(meal, 1L, (String) attempt[0], (byte[]) attempt[1]), null, owner)).as((String) attempt[0]).isEqualTo("422 DOMAIN_VIOLATION file");
        assertThat(api.send(multipart(HttpMethod.PUT, path(meal) + "/photo").header("If-Match", match(1)), null, owner).getStatus()).as("no file").isEqualTo(400);
        assertThat(photo(read(meal))).isEqualTo(photo(meal));
        assertThat(photos()).hasSize(1);
        assertThat(api.send(upload(meal, 1L, "a.png", limit), null, owner).getStatus()).as("exactly 2 MB").isEqualTo(200);
    }

    @Test
    void aPhotoOpensOnlyByItsLinkAndUntilItExpires() throws Exception {
        JsonNode meal = withPhoto(lunch(), PNG);
        String url = "/api/v1" + meal.path("photo").path("url").asString();
        assertThat(meal.path("photo").path("expiresAt").asString()).isEqualTo("2026-12-25T15:05:00Z");
        MockHttpServletResponse opened = mvc.perform(get(url)).andReturn().getResponse();
        assertThat(opened.getStatus()).as("without a session").isEqualTo(200);
        assertThat(opened.getContentType()).isEqualTo("image/png");
        assertThat(opened.getHeader("Cache-Control")).isEqualTo("no-store");
        assertThat(opened.getHeader("Content-Security-Policy")).startsWith("default-src 'none'; sandbox;");
        assertThat(opened.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        String expires = url.replaceAll(".*expires=(\\d+).*", "$1");
        for (String wrong : List.of(url.replaceAll("\\?.*", ""), url.replace("expires=" + expires, "expires=" + (Long.parseLong(expires) + 60)),
                url.replaceAll("content/[0-9a-f-]{36}", "content/" + UUID.randomUUID()), url.replaceAll("signature=.*", "signature=x"),
                url.replace("/health/meals/", "/health/exercises/custom/")))
            assertThat(mvc.perform(get(wrong)).andReturn().getResponse().getStatus()).as(wrong).isEqualTo(404);
        today.set("2026-12-25T15:05:00Z");
        assertThat(mvc.perform(get(url)).andReturn().getResponse().getStatus()).as("expired").isEqualTo(404);
    }

    /**
     * A day on record keeps the id and the type of the photo that the meal had. Its table comes with #326, so a second row
     * of the only table of MealPhotoFiles.TABLES stands for it here.
     */
    @Test
    void changingOrRemovingThePhotoKeepsTheImageOfADayOnRecord() throws Exception {
        JsonNode meal = withPhoto(lunch(), PNG);
        String replaced = dayWithThePhotoOf(meal);
        JsonNode second = withPhoto(meal, JPG);
        String removed = dayWithThePhotoOf(second);
        JsonNode none = api.ok(delete(path(meal) + "/photo").header("If-Match", match(2)), null, owner);
        JsonNode third = withPhoto(none, WEBP);
        String deleted = dayWithThePhotoOf(third);
        assertThat(api.send(delete(path(meal)).header("If-Match", match(4)), null, owner).getStatus()).isEqualTo(204);
        cleanupAfter(Duration.ofDays(30));
        assertThat(names(photos())).containsExactlyInAnyOrder(photo(meal), photo(second), photo(third));
        for (var day : Map.of(replaced, PNG, removed, JPG, deleted, WEBP).entrySet())
            assertThat(content(mealOf(api.day(owner, day.getKey()), "LUNCH").path("items").get(0)).getContentAsByteArray()).isEqualTo(day.getValue());

        JsonNode lunch = mealOf(api.day(owner, replaced), "LUNCH");
        JsonNode twice = api.ok(put(DIET + "/days/" + replaced + "/meals/LUNCH").header("If-Match", match(lunch.path("version").asLong())),
            "{\"items\":[{\"itemId\":" + lunch.path("items").get(0).path("id") + ",\"quantity\":2}]}", owner);
        assertThat(content(mealOf(twice, "LUNCH").path("items").get(0)).getContentAsByteArray()).as("another quantity keeps the photo").isEqualTo(PNG);
        api.ok(put(DIET + "/days/" + deleted + "/meals/LUNCH").header("If-Match", match(mealOf(api.day(owner, deleted), "LUNCH").path("version").asLong())),
            "{\"items\":[]}", owner);
        assertThat(names(photos())).as("the last one to show it takes the file").containsExactlyInAnyOrder(photo(meal), photo(second));
    }

    @Test
    void theCleanupForgetsOnlyWhatNoMealShows() throws Exception {
        JsonNode used = withPhoto(withPhoto(lunch(), PNG), JPG);
        Path unknown = Files.write(disk.resolve("photos").resolve(UUID.randomUUID().toString()), PNG), interrupted = Files.write(disk.resolve("photos").resolve(register()), PNG);
        cleanupAfter(Duration.ofMinutes(9));
        assertThat(interrupted).as("maybe still in progress").exists();
        cleanupAfter(Duration.ofMinutes(11));
        assertThat(interrupted).doesNotExist();
        assertThat(names(photos())).containsExactlyInAnyOrder(photo(used), unknown.getFileName().toString());
        assertThat(registered()).containsExactly(photo(used));
    }

    @Test
    void photosSentAtTheSameTimeLeaveOneFileAndNeedOneConnectionEach() throws Exception {
        JsonNode meal = lunch();
        List<Integer> answers = together(6, i -> api.send(upload(meal, 0L, "a.png", PNG), null, owner).getStatus());
        assertThat(answers).filteredOn(status -> status == 200).hasSize(1);
        assertThat(answers).filteredOn(status -> status == 409).hasSize(5);
        assertThat(photos()).hasSize(1);
        int spare = db.getDataSource().unwrap(HikariDataSource.class).getMaximumPoolSize() - 1;
        List<Connection> busy = new ArrayList<>();
        try {
            for (int i = 0; i < spare; i++) busy.add(db.getDataSource().getConnection());
            var upload = new FutureTask<>(() -> withPhoto(meal, 1L, PNG));
            Thread.ofVirtual().start(upload);
            assertThat(upload.get(10, TimeUnit.SECONDS).path("version").asLong()).isEqualTo(2);
        } finally {
            for (Connection connection : busy) connection.close();
        }
    }

    /** A food removed while a meal takes it: one of the two is refused, and the meal never loses a food. */
    @Test
    void aFoodRemovedWhileAMealTakesItLeavesNoHole() throws Exception {
        for (int round = 0; round < 6; round++) {
            long food = id(api.food(owner, "Pão"));
            List<Integer> answers = together(2, i -> i == 0
                ? api.send(delete(CUSTOM_FOODS + "/" + food).header("If-Match", match(0)), null, owner).getStatus()
                : api.post(MEALS, UUID.randomUUID().toString(), meal("Café", item("CUSTOM", food, "1", "1 unidade")), owner).getStatus());
            assertThat(answers).isIn(List.of(204, 404), List.of(422, 201));
        }
        api.ok(get(MEALS), null, owner);
    }

    @Test
    void theNumberOfMealsAndFoodsDoesNotChangeTheNumberOfQueries() throws Exception {
        String word = "q" + UUID.randomUUID().toString().substring(0, 8);
        long food = id(api.food(owner, "Pão " + word));
        String[] items = {taco(RICE, "1", null), item("CUSTOM", food, "1", "1 unidade")};
        JsonNode small = api.create(MEALS, meal(word, items), owner);
        long page = statements(get(MEALS)), search = statements(get(FOODS).param("q", word)), one = statements(get(path(small)));
        String[] many = {taco(RICE, "1", null), taco(CHICKEN, "1", null), taco(BEANS, "1", "1 concha média"), taco(EGG, "1", "1 unidade"), taco(OIL, "1", null),
            item("CUSTOM", food, "1", "1 unidade"), item("CUSTOM", id(api.food(owner, "Queijo " + word)), "1", "1 unidade")};
        JsonNode large = small;
        for (int i = 0; i < 8; i++) large = api.create(MEALS, meal(word + " " + i, many), owner);
        assertThat(statements(get(MEALS))).as("the page").isEqualTo(page);
        assertThat(read(large).path("items")).as("every food with its portions").extracting(i -> i.path("portions").size()).contains(1);
        assertThat(statements(get(FOODS).param("q", word))).as("the search").isEqualTo(search);
        assertThat(statements(get(path(large)))).as("one meal").isEqualTo(one);
        assertThat(api.ok(get(MEALS).param("size", "2"), null, owner).path("content")).hasSize(2);
        assertThat(api.refusal(get(MEALS).param("size", "101"), null, owner)).isEqualTo("400 INVALID_REQUEST page");
    }

    @Test
    void theDatabaseAlsoRefusesWhatTheApiRefuses() throws Exception {
        long meal = id(lunch()), food = tacoId(RICE);
        String insert = "insert into health_saved_meal_item(user_id,meal_id,position,taco_food_id,custom_food_id,quantity,portion_name,portion_amount) values(" + owner.id() + "," + meal + ",9,";
        for (String wrong : List.of("null,null,1,null,null", food + ",null,0,null,null", food + ",null,1,'1 porção',null", food + ",null,1,null,50", food + ",null,null,null,null"))
            assertThatThrownBy(() -> db.update(insert + wrong + ")")).as(wrong).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> db.update("update health_saved_meal set photo_id=gen_random_uuid() where id=?", meal)).as("a photo without its type").isInstanceOf(DataIntegrityViolationException.class);
        assertThat(db.update(insert + food + ",null,1,null,null)")).isEqualTo(1);
    }

    @Test
    void whatThePersonWritesNeverReachesTheLog(CapturedOutput output) throws Exception {
        String secret = "pessoal-" + UUID.randomUUID();
        JsonNode meal = withPhoto(api.create(MEALS, meal(secret, taco(RICE, "1", null)), owner), PNG);
        api.send(put(path(meal)).header("If-Match", match(1)), meal(secret, taco(RICE, "1", secret)), owner);
        api.send(put(path(meal)).header("If-Match", match(1)), meal(secret).substring(1), owner);
        api.send(upload(meal, 1L, secret + ".gif", PNG), null, owner);
        content(meal);
        assertThat(output.getAll()).doesNotContain(secret, meal.path("photo").path("url").asString().replaceAll(".*signature=", ""));
    }

    private interface Call<T> { T run(int index) throws Exception; }

    private static <T> List<T> together(int callers, Call<T> call) throws Exception {
        CyclicBarrier start = new CyclicBarrier(callers);
        List<Future<T>> answers = new ArrayList<>();
        try (var threads = Executors.newFixedThreadPool(callers)) {
            for (int i = 0; i < callers; i++) {
                int index = i;
                answers.add(threads.submit(() -> { start.await(10, TimeUnit.SECONDS); return call.run(index); }));
            }
        }
        List<T> results = new ArrayList<>();
        for (var answer : answers) results.add(answer.get());
        return results;
    }

    private long statements(AbstractMockHttpServletRequestBuilder<?> request) throws Exception {
        Statistics statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        api.ok(request, null, owner);
        assertThat(statistics.getPrepareStatementCount()).isPositive();
        return statistics.getPrepareStatementCount();
    }

    private JsonNode lunch() throws Exception { return api.create(MEALS, meal("Marmita", taco(CHICKEN, "150", null), taco(RICE, "100", null)), owner); }

    private String taco(int number, String quantity, String portion) { return item("TACO", tacoId(number), quantity, portion); }

    private long tacoId(int number) { return db.queryForObject("select id from health_food_catalog where source_id = ?", Long.class, number); }

    /** Records the meal as eaten and answers the day. */
    private String dayWithThePhotoOf(JsonNode meal) throws Exception {
        String day = "2026-12-" + (10 + days++);
        api.eat(owner, day, "LUNCH", choice("SAVED_MEAL", id(meal), "1", null));
        return day;
    }

    private AbstractMockHttpServletRequestBuilder<?> upload(JsonNode meal, Long version, String name, byte[] content) {
        var request = multipart(HttpMethod.PUT, path(meal) + "/photo").file(new MockMultipartFile("file", name, "image/png", content));
        return version == null ? request : request.header("If-Match", match(version));
    }

    private JsonNode withPhoto(JsonNode meal, byte[] content) throws Exception { return withPhoto(meal, meal.path("version").asLong(), content); }

    private JsonNode withPhoto(JsonNode meal, long version, byte[] content) throws Exception {
        String name = content == PNG ? "a.png" : content == JPG ? "a.jpg" : "a.webp";
        return api.ok(upload(meal, version, name, content), null, owner);
    }

    private JsonNode read(JsonNode meal) throws Exception { return api.ok(get(path(meal)), null, owner); }

    private static long id(JsonNode resource) { return resource.path("id").asLong(); }

    private static String path(JsonNode meal) { return MEALS + "/" + id(meal); }

    private static String photo(JsonNode meal) { return meal.path("photo").path("url").asString().replaceAll(".*content/([0-9a-f-]{36}).*", "$1"); }

    private MockHttpServletResponse content(JsonNode meal) throws Exception {
        return mvc.perform(get("/api/v1" + meal.path("photo").path("url").asString())).andReturn().getResponse();
    }

    /** Without the signature, that changes, and with 100 and 100.0 as the same number, whatever the order of the fields. */
    private JsonNode same(JsonNode meal) {
        return json.readTree(meal.toString().replaceAll("expires=\\d+&signature=[^\"]+", "").replaceAll("(:\\d+)\\.0+(?=[,}])", "$1"));
    }

    private static int rounded(JsonNode kcal) { return kcal.decimalValue().setScale(0, java.math.RoundingMode.HALF_UP).intValue(); }

    private static List<Path> photos() throws Exception {
        if (!Files.isDirectory(disk.resolve("photos"))) return List.of();
        try (var found = Files.list(disk.resolve("photos"))) { return found.toList(); }
    }

    private static List<String> names(List<Path> files) { return files.stream().map(file -> file.getFileName().toString()).toList(); }

    private List<String> registered() { return db.queryForList("select cast(id as text) from health_meal_photo", String.class); }

    private String register() {
        String id = UUID.randomUUID().toString();
        db.update("insert into health_meal_photo(id, created_at) values(cast(? as uuid), ?)", id, Timestamp.from(today.instant()));
        return id;
    }

    /** The photos keep the time of their upload; the clock goes ahead. */
    private void cleanupAfter(Duration time) {
        today.set(java.time.Instant.parse("2026-12-25T15:00:00Z").plus(time).toString());
        try { files.cleanup(); }
        finally { today.setDay("2026-12-25"); }
    }

    private long count() { return db.queryForObject("select count(*) from health_saved_meal where user_id=?", Long.class, owner.id()); }
}
