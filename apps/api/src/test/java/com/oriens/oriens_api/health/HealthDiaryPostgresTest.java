package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;

import static com.oriens.oriens_api.health.HealthApi.*;
import static com.oriens.oriens_api.health.HealthMealPlansPostgresTest.kcal;
import static com.oriens.oriens_api.health.HealthMealPlansPostgresTest.quick;
import static com.oriens.oriens_api.health.HealthMealPlansPostgresTest.together;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #326: the meals and the water of each day, with the examples of the spec. 25/12/2026 is a Friday. */
@DietTest
class HealthDiaryPostgresTest {
    private static final String DAY = "2026-12-25";
    private static final int CHICKEN = 410;

    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay(DAY);
        owner = api.account();
    }

    /** The example of the spec: 150 g of a food with 159 kcal, 32 g, 0 g and 2.5 g in 100 g. */
    @Test
    void aHundredAndFiftyGramsOfTheChickenOfTheSpecKeepItsValues() throws Exception {
        JsonNode item = mealOf(api.eat(owner, DAY, "LUNCH", choice("TACO", tacoId(CHICKEN), "150", null)), "LUNCH").path("items").get(0);
        JsonNode values = item.path("nutrition");
        assertThat(List.of(values.path("kcal").asString(), values.path("proteinG").asString(), values.path("carbsG").asString(), values.path("fatG").asString()))
            .containsExactly("238.5", "48.0", "0.0", "3.8");
        assertThat(item.path("source").asString() + " " + item.path("quantity").asInt() + " " + item.path("unit").asString()).isEqualTo("TACO 150 G");
        assertThat(item.path("baseAmount").asInt() + " " + item.path("baseNutrition").path("kcal").asInt()).isEqualTo("100 159");
    }

    /** The example of the spec: 353 and 657 are 1,010 while the 528 of the snack wait for the check. */
    @Test
    void onlyTheMealsWithACheckCount() throws Exception {
        specPlan();
        assertThat(api.day(owner, DAY).path("intake").path("nutrition").isNull()).as("nothing was eaten, which is not zero").isTrue();
        api.answer(owner, DAY, "BREAKFAST", "EATEN");
        assertThat(eaten(api.answer(owner, DAY, "LUNCH", "EATEN"))).isEqualTo(1010);
        assertThat(eaten(api.answer(owner, DAY, "SNACK", "EATEN"))).isEqualTo(1538);
        JsonNode back = api.answer(owner, DAY, "SNACK", "PENDING");
        assertThat(eaten(back)).isEqualTo(1010);
        assertThat(kcal(back, "SNACK")).as("it goes back to what was planned").isEqualTo(528);
        assertThat(eaten(api.answer(owner, DAY, "LUNCH", "SKIPPED"))).isEqualTo(353);
    }

    @Test
    void repeatingTheCheckDuplicatesNothing() throws Exception {
        specPlan();
        assertThat(together(5, i -> api.send(status(DAY, "LUNCH", 0), "{\"status\":\"EATEN\"}", owner).getStatus())).containsOnly(200);
        assertThat(eaten(api.day(owner, DAY))).isEqualTo(657);
        assertThat(rows("health_nutrition_entry")).isEqualTo(1);
        assertThat(rows("health_meal_day")).isEqualTo(1);
        assertThat(api.refusal(status(DAY, "LUNCH", 0), "{\"status\":\"SKIPPED\"}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/meals/LUNCH/status"), "{\"status\":\"SKIPPED\"}", owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
    }

    @Test
    void openingADayWritesNothing() throws Exception {
        specPlan();
        assertThat(api.day(owner, DAY).path("version").asLong()).isZero();
        api.ok(get(DIET + "/pending-meals"), null, owner);
        api.ok(get("/api/v1/health/summary"), null, owner);
        api.ok(get("/api/v1/health/evolution"), null, owner);
        for (String table : List.of("health_meal_day", "health_nutrition_entry", "health_daily_goal", "health_water_log")) assertThat(rows(table)).as(table).isZero();
    }

    @Test
    void aChangeInTheDayLeavesThePlanAndTheOtherDaysAlone() throws Exception {
        JsonNode plan = specPlan();
        JsonNode lunch = mealOf(api.day(owner, DAY), "LUNCH");
        String kept = "{\"itemId\":" + lunch.path("items").get(0).path("id") + ",\"quantity\":2}";
        JsonNode day = adjust("LUNCH", 0, kept, quick("10"));
        assertThat(kcal(day, "LUNCH")).isEqualTo(1324);
        assertThat(mealOf(day, "LUNCH").path("adjusted").asBoolean()).isTrue();
        assertThat(mealOf(day, "LUNCH").path("status").asString()).as("it still waits for an answer").isEqualTo("PENDING");
        assertThat(mealOf(day, "LUNCH").path("items").get(1).path("name").asString()).isEqualTo("Lançamento rápido");
        assertThat(mealOf(day, "SNACK").path("adjusted").asBoolean()).isFalse();

        assertThat(api.ok(get(PLANS + "/" + plan.path("id")), null, owner)).isEqualTo(plan);
        assertThat(kcal(api.day(owner, "2027-01-01"), "LUNCH")).isEqualTo(657);
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/meals/LUNCH").header("If-Match", match(0)), "{\"items\":[]}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/meals/LUNCH").header("If-Match", match(version(day, "LUNCH"))), "{\"items\":[" + kept + "]}", owner))
            .as("the item of the plan is no longer the one of the day").isEqualTo("404 NOT_FOUND");
    }

    @Test
    void takingEverythingOutIsNotEatingAndPuttingBackIsEating() throws Exception {
        specPlan();
        JsonNode none = adjust("LUNCH", 0);
        assertThat(mealOf(none, "LUNCH").path("status").asString()).isEqualTo("SKIPPED");
        assertThat(api.refusal(status(DAY, "LUNCH", version(none, "LUNCH")), "{\"status\":\"EATEN\"}", owner)).isEqualTo("422 MEAL_EMPTY");
        assertThat(mealOf(api.answer(owner, DAY, "LUNCH", "PENDING"), "LUNCH").toString()).as("back to the plan").contains("\"adjusted\":false").contains("657");

        api.answer(owner, DAY, "LUNCH", "SKIPPED");
        JsonNode instead = mealOf(api.eat(owner, DAY, "LUNCH", quick("80")), "LUNCH");
        assertThat(instead.path("status").asString()).isEqualTo("EATEN");
        assertThat(instead.path("items")).as("what was not eaten gives way").hasSize(1);
        JsonNode supper = api.eat(owner, DAY, "SUPPER", quick("20"));
        assertThat(mealOf(supper, "SUPPER").path("status").asString()).as("nothing was planned").isEqualTo("EATEN");
        assertThat(eaten(supper)).isEqualTo(100);
        assertThat(kcal(api.answer(owner, DAY, "SUPPER", "PENDING"), "SUPPER")).as("unchecking keeps what the person wrote").isEqualTo(20);
    }

    @Test
    void anotherPlanOnlyForTheDayKeepsTheAnsweredMeals() throws Exception {
        specPlan();
        long other = api.create(PLANS, plan("Fim de semana", "6", planned("LUNCH", api.portionOf(owner, "Massa", "900")),
            planned("BREAKFAST", api.portionOf(owner, "Bolo", "400"))), owner).path("id").asLong();
        api.answer(owner, DAY, "BREAKFAST", "EATEN");
        JsonNode adjusted = api.eat(owner, DAY, "SNACK", quick("1"));

        JsonNode day = choosePlan(DAY, adjusted.path("version").asLong(), "" + other);
        assertThat(List.of(kcal(day, "BREAKFAST"), kcal(day, "LUNCH"), kcal(day, "SNACK"))).containsExactly(353, 900, 0);
        assertThat(day.path("plan").path("chosen").asBoolean()).isTrue();
        assertThat(kcal(api.day(owner, "2027-01-01"), "LUNCH")).isEqualTo(657);
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/plan").header("If-Match", match(0)), "{\"planId\":null}", owner)).isEqualTo("409 VERSION_CONFLICT version");

        JsonNode none = choosePlan(DAY, day.path("version").asLong(), "null");
        assertThat(none.path("plan").isNull()).isTrue();
        assertThat(List.of(kcal(none, "BREAKFAST"), kcal(none, "LUNCH"))).containsExactly(353, 0);
        long usual = api.day(owner, "2027-01-01").path("plan").path("id").asLong();
        JsonNode back = choosePlan(DAY, none.path("version").asLong(), "" + usual);
        assertThat(back.path("plan").path("chosen").asBoolean()).as("the plan of the day of the week is not an exception").isFalse();
        assertThat(kcal(back, "LUNCH")).isEqualTo(657);
        assertThat(kcal(choosePlan("2027-01-02", 0, "" + usual), "LUNCH")).as("a day to come").isEqualTo(657);
    }

    /** The plan chosen for a day is the one it was then, even after an edit and a removal. */
    @Test
    void theChosenPlanOfAPastDayStaysAsItWas() throws Exception {
        specPlan();
        JsonNode other = api.create(PLANS, plan("Outro", "", planned("LUNCH", api.portionOf(owner, "Massa", "900"))), owner);
        choosePlan(DAY, 0, "" + other.path("id"));
        today.setDay("2026-12-26");
        String path = PLANS + "/" + other.path("id");
        JsonNode edited = api.ok(put(path).header("If-Match", match(0)), plan("Outro", "", planned("LUNCH", quickless("50"))), owner);
        assertThat(kcal(api.day(owner, DAY), "LUNCH")).isEqualTo(900);
        assertThat(api.send(delete(path).header("If-Match", match(edited.path("version").asLong())), null, owner).getStatus()).isEqualTo(204);
        assertThat(kcal(api.day(owner, DAY), "LUNCH")).isEqualTo(900);
    }

    /** The earlier day takes a copy; a day to come follows the plan, and goes back to its own when the plan leaves. */
    @Test
    void aNewPlanCanBeChosenForAnEarlierDayAndForADayToCome() throws Exception {
        today.setDay("2026-12-11");
        specPlan();
        today.setDay(DAY);
        JsonNode other = api.create(PLANS, plan("Novo", "", planned("LUNCH", api.portionOf(owner, "Massa", "900"))), owner);
        String path = PLANS + "/" + other.path("id"), choice = "" + other.path("id");
        assertThat(kcal(choosePlan("2026-12-18", 0, choice), "LUNCH")).isEqualTo(900);
        assertThat(kcal(choosePlan("2027-01-08", 0, choice), "LUNCH")).isEqualTo(900);
        assertThat(pending()).contains("2026-12-18 LUNCH");

        JsonNode edited = api.ok(put(path).header("If-Match", match(0)), plan("Novo", "", planned("LUNCH", api.portionOf(owner, "Outra", "50"))), owner);
        assertThat(kcal(api.day(owner, "2026-12-18"), "LUNCH")).isEqualTo(900);
        assertThat(kcal(api.day(owner, "2027-01-08"), "LUNCH")).isEqualTo(50);
        assertThat(api.send(delete(path).header("If-Match", match(edited.path("version").asLong())), null, owner).getStatus()).isEqualTo(204);
        assertThat(kcal(api.day(owner, "2026-12-18"), "LUNCH")).isEqualTo(900);
        assertThat(kcal(api.day(owner, "2027-01-08"), "LUNCH")).as("the plan of its day of the week").isEqualTo(657);
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/plan").header("If-Match", match(0)), "{\"planId\":" + choice + "}", owner)).isEqualTo("404 NOT_FOUND");
    }

    /** Only the foods change from the second edit on, and the row of the meal stays equal. */
    @Test
    void everyChangeOfTheFoodsMovesTheVersionOnce() throws Exception {
        JsonNode first = adjust("LUNCH", 0, quick("10"));
        JsonNode second = adjust("LUNCH", version(first, "LUNCH"), quick("20"));
        assertThat(List.of(version(first, "LUNCH"), version(second, "LUNCH"))).containsExactly(1L, 2L);
        assertThat(second.path("version").asLong()).as("the day moves with its meals").isEqualTo(2);
        refusesTheOldVersion("LUNCH", 1, second);
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/plan").header("If-Match", match(1)), "{\"planId\":null}", owner)).isEqualTo("409 VERSION_CONFLICT version");

        JsonNode one = api.eat(owner, DAY, "DINNER", quick("10"));
        JsonNode two = api.eat(owner, DAY, "DINNER", quick("20"));
        assertThat(List.of(version(one, "DINNER"), version(two, "DINNER"))).containsExactly(1L, 2L);
        refusesTheOldVersion("DINNER", 1, two);
        assertThat(version(adjust("DINNER", 2), "DINNER")).isEqualTo(3);
        assertThat(version(api.ok(status(DAY, "DINNER", 1), "{\"status\":\"SKIPPED\"}", owner), "DINNER")).as("the same answer").isEqualTo(3);
    }

    /** Two devices with the same version: one change enters and the other is told. */
    @Test
    void ofTwoChangesAtTheSameTimeOnlyOneEnters() throws Exception {
        long version = version(adjust("LUNCH", 0, quick("10")), "LUNCH");
        assertThat(together(4, i -> api.send(put(DIET + "/days/" + DAY + "/meals/LUNCH").header("If-Match", match(version)),
            "{\"items\":[" + quick("" + (20 + i)) + "]}", owner).getStatus())).containsExactlyInAnyOrder(200, 409, 409, 409);
        assertThat(version(api.day(owner, DAY), "LUNCH")).isEqualTo(version + 1);
    }

    @Test
    void choosingAPlanMovesTheVersionOfEachMealOnce() throws Exception {
        JsonNode other = api.create(PLANS, plan("Novo", "", planned("LUNCH", api.portionOf(owner, "Massa", "900"))), owner);
        for (String date : List.of("2026-12-18", DAY)) {
            JsonNode day = choosePlan(date, 0, "" + other.path("id"));
            assertThat(day.path("meals").valueStream().map(meal -> meal.path("version").asLong())).as(date).containsOnly(1L);
        }
        JsonNode adjusted = adjust("LUNCH", 1, quick("10"));
        assertThat(version(choosePlan(DAY, adjusted.path("version").asLong(), "" + other.path("id")), "LUNCH")).isEqualTo(version(adjusted, "LUNCH") + 1);
        JsonNode again = choosePlan("2026-12-18", 5, "" + other.path("id"));
        assertThat(version(again, "LUNCH")).as("the foods were copied again").isEqualTo(2);
        assertThat(api.refusal(status("2026-12-18", "LUNCH", 1), "{\"status\":\"EATEN\"}", owner)).isEqualTo("409 VERSION_CONFLICT version");
    }

    /** The plan began after the day, so the copy is all that the day has of it. */
    @Test
    void uncheckingAnEarlierDayKeepsItsCopyOfANewPlan() throws Exception {
        String before = "2026-12-18";
        JsonNode other = api.create(PLANS, plan("Novo", "", planned("BREAKFAST", api.portionOf(owner, "Bolo", "400")),
            planned("LUNCH", api.portionOf(owner, "Massa", "900"))), owner);
        String path = PLANS + "/" + other.path("id");
        choosePlan(before, 0, "" + other.path("id"));
        api.answer(owner, before, "LUNCH", "EATEN");
        assertThat(kcal(api.answer(owner, before, "LUNCH", "PENDING"), "LUNCH")).isEqualTo(900);
        String breakfast = DIET + "/days/" + before + "/meals/BREAKFAST";
        JsonNode emptied = api.ok(put(breakfast).header("If-Match", match(version(api.day(owner, before), "BREAKFAST"))), "{\"items\":[]}", owner);
        JsonNode back = api.ok(status(before, "BREAKFAST", version(emptied, "BREAKFAST")), "{\"status\":\"PENDING\"}", owner);
        assertThat(kcal(back, "BREAKFAST")).as("an emptied meal takes the foods of the plan again").isEqualTo(400);
        assertThat(mealOf(back, "BREAKFAST").path("adjusted").asBoolean()).isFalse();

        JsonNode edited = api.ok(put(path).header("If-Match", match(0)), plan("Novo", "", planned("BREAKFAST", api.portionOf(owner, "Outro", "40")),
            planned("LUNCH", api.portionOf(owner, "Outra", "50")), planned("DINNER", api.portionOf(owner, "Sopa", "60"))), owner);
        api.answer(owner, before, "LUNCH", "SKIPPED");
        api.answer(owner, before, "LUNCH", "PENDING");
        api.answer(owner, before, "DINNER", "SKIPPED");
        assertThat(kcalOf(api.answer(owner, before, "DINNER", "PENDING"))).as("with the plan edited").containsExactly(400, 900, 0);

        assertThat(api.send(delete(path).header("If-Match", match(edited.path("version").asLong())), null, owner).getStatus()).isEqualTo(204);
        api.answer(owner, before, "LUNCH", "EATEN");
        assertThat(kcalOf(api.answer(owner, before, "LUNCH", "PENDING"))).as("with the plan deleted").containsExactly(400, 900, 0);
        assertThat(pending()).containsExactly("2026-12-18 BREAKFAST LUNCH");
    }

    @Test
    void whatNobodyEatsIsRefused() throws Exception {
        String items = DIET + "/days/" + DAY + "/meals/LUNCH/items", big = api.portionOf(owner, "Tudo", "9999.9").replace("\"quantity\":1", "\"quantity\":11");
        assertThat(api.refusal(post(items).header("Idempotency-Key", UUID.randomUUID()), big, owner)).isEqualTo("400 INVALID_REQUEST items");
        adjust("LUNCH", 0, java.util.Collections.nCopies(40, quick("1")).toArray(String[]::new));
        assertThat(api.refusal(post(items).header("Idempotency-Key", UUID.randomUUID()), quick("1"), owner)).isEqualTo("422 MEAL_ITEM_LIMIT");
        for (String path : List.of("/days/1899-12-31", "/days/2030-01-01", "/days/hoje")) assertThat(api.refusal(get(DIET + path), null, owner)).startsWith("400 INVALID_REQUEST");
        db.update("insert into health_water_log(user_id,day,amount_ml,created_at) select ?, date '2026-12-25', 1, now() from generate_series(1, 100)", owner.id());
        assertThat(api.refusal(post(DIET + "/days/" + DAY + "/water").header("Idempotency-Key", UUID.randomUUID()), "{\"amountMl\":1}", owner)).isEqualTo("422 WATER_LIMIT");
    }

    @Test
    void anEarlierDayGoesBackToItsPlanEvenAfterThePlanWasDeleted() throws Exception {
        today.setDay("2026-12-11");
        String plan = "" + specPlan().path("id");
        today.setDay(DAY);
        assertThat(api.send(delete(PLANS + "/" + plan).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        JsonNode none = choosePlan("2026-12-18", 0, "null");
        assertThat(kcal(none, "LUNCH")).isZero();
        assertThat(kcal(choosePlan("2026-12-18", none.path("version").asLong(), plan), "LUNCH")).isEqualTo(657);
    }

    /** Changing or removing the origin never rewrites what was eaten. */
    @Test
    void aRecordKeepsTheFoodAndTheSavedMealOfItsMoment() throws Exception {
        long food = api.food(owner, "Pão").path("id").asLong();
        long inMeal = api.create(CUSTOM_FOODS, food("Queijo", "1 fatia", "80"), owner).path("id").asLong();
        String meal = MEALS + "/" + api.create(MEALS, meal("Lanche", item("CUSTOM", inMeal, "2", "1 fatia"), item("TACO", tacoId(CHICKEN), "100", null)), owner).path("id");
        api.eat(owner, DAY, "SNACK", choice("CUSTOM", food, "2", "1 unidade"));
        JsonNode before = api.eat(owner, DAY, "SNACK", choice("SAVED_MEAL", Long.parseLong(meal.replaceAll(".*/", "")), "1", null));
        assertThat(eaten(before)).isEqualTo(200 + 160 + 159);
        assertThat(mealOf(before, "SNACK").path("items")).as("a saved meal is one item").hasSize(2);
        assertThat(before.path("attributions").valueStream().map(credit -> credit.path("source").asString())).as("the source inside the meal").containsExactly("TACO");
        assertThat(mealOf(before, "SNACK").path("intake").path("missing")).hasToString("[\"PROTEIN\",\"CARBS\",\"FAT\",\"FIBER\"]");

        api.ok(put(CUSTOM_FOODS + "/" + food).header("If-Match", match(0)), food("Outro", "1 kg", "9000"), owner);
        api.ok(put(meal).header("If-Match", match(0)), meal("Outra", item("CUSTOM", food, "1", "1 kg")), owner);
        JsonNode after = api.day(owner, DAY);
        assertThat(mealOf(after, "SNACK")).isEqualTo(mealOf(before, "SNACK"));
        api.send(delete(meal).header("If-Match", match(api.ok(get(meal), null, owner).path("version").asLong())), null, owner);
        assertThat(api.send(delete(CUSTOM_FOODS + "/" + food).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);

        JsonNode orphan = api.day(owner, DAY);
        assertThat(eaten(orphan)).isEqualTo(519);
        assertThat(mealOf(orphan, "SNACK").path("items").valueStream().map(row -> row.path("name").asString() + " " + row.path("originId"))).containsExactly("Pão null", "Lanche null");
        assertThat(orphan.path("attributions")).hasSize(1);
        assertThat(kcal(adjust("SNACK", version(orphan, "SNACK"), "{\"itemId\":" + mealOf(orphan, "SNACK").path("items").get(0).path("id") + ",\"quantity\":3}"), "SNACK"))
            .as("another quantity comes from what was recorded").isEqualTo(300);
    }

    /** 14:00 in Recife is 17:00 in UTC. */
    @Test
    void aPlannedMealWaitsInTheNoticeOnlyAfterItsTimeAndUntilItsAnswer() throws Exception {
        today.setDay("2026-12-18");
        specPlan();
        today.set("2026-12-18T17:00:00Z");
        assertThat(pending()).containsExactly("2026-12-18 BREAKFAST");
        today.set("2026-12-18T17:00:01Z");
        assertThat(pending()).containsExactly("2026-12-18 BREAKFAST LUNCH");
        today.set("2026-12-25T13:00:00Z");
        assertThat(pending()).containsExactly("2026-12-25 BREAKFAST", "2026-12-18 BREAKFAST LUNCH SNACK");

        api.answer(owner, "2026-12-18", "LUNCH", "EATEN");
        api.answer(owner, "2026-12-18", "SNACK", "SKIPPED");
        assertThat(pending()).containsExactly("2026-12-25 BREAKFAST", "2026-12-18 BREAKFAST");
        api.answer(owner, "2026-12-18", "LUNCH", "PENDING");
        assertThat(pending()).containsExactly("2026-12-25 BREAKFAST", "2026-12-18 BREAKFAST LUNCH");
        today.setDay("2027-01-17");
        assertThat(pending()).as("30 days, today included").noneMatch(row -> row.startsWith("2026-12-18")).hasSize(4);
    }

    /** 23:59 on Friday in Recife is already Saturday in UTC. */
    @Test
    void theDayTurnsAtMidnightInRecife() throws Exception {
        today.set("2026-12-26T02:59:00Z");
        assertThat(api.refusal(post(DIET + "/days/2026-12-26/water").header("Idempotency-Key", UUID.randomUUID()), "{\"amountMl\":250}", owner)).isEqualTo("422 DATE_IN_FUTURE date");
        assertThat(api.refusal(post(DIET + "/days/2026-12-26/meals/LUNCH/items").header("Idempotency-Key", UUID.randomUUID()), quick("1"), owner)).isEqualTo("422 DATE_IN_FUTURE date");
        assertThat(api.ok(get("/api/v1/health/summary"), null, owner).path("date").asString()).isEqualTo(DAY);
        today.set("2026-12-26T03:00:00Z");
        water("2026-12-26", 250);
        assertThat(api.ok(get("/api/v1/health/summary"), null, owner).path("date").asString()).isEqualTo("2026-12-26");
    }

    @Test
    void waterIsAddedAndRemoved() throws Exception {
        assertThat(api.day(owner, DAY).path("water").path("totalMl").isNull()).as("nothing recorded is not zero").isTrue();
        long first = water(DAY, 250);
        water(DAY, 500);
        assertThat(api.day(owner, DAY).path("water").path("totalMl").asInt()).isEqualTo(750);
        assertThat(api.send(delete(DIET + "/water/" + first), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.day(owner, DAY).path("water").path("totalMl").asInt()).isEqualTo(500);
        for (String amount : List.of("0", "5001", "null", "1.5"))
            assertThat(api.refusal(post(DIET + "/days/" + DAY + "/water").header("Idempotency-Key", UUID.randomUUID()), "{\"amountMl\":" + amount + "}", owner)).startsWith("400 INVALID_REQUEST");
    }

    @Test
    void theSameKeyRecordsOnlyOnce() throws Exception {
        String key = UUID.randomUUID().toString(), items = DIET + "/days/" + DAY + "/meals/DINNER/items", water = DIET + "/days/" + DAY + "/water";
        long saved = api.create(MEALS, meal("Jantar", item("TACO", tacoId(CHICKEN), "100", null)), owner).path("id").asLong();
        assertThat(together(4, i -> api.post(items, key, choice("SAVED_MEAL", saved, "1", null), owner).getStatus())).containsOnly(201);
        assertThat(together(4, i -> api.post(water, key, "{\"amountMl\":250}", owner).getStatus())).containsOnly(201);
        assertThat(eaten(api.day(owner, DAY))).isEqualTo(159);
        assertThat(api.day(owner, DAY).path("water").path("totalMl").asInt()).isEqualTo(250);
        assertThat(api.refusal(post(items).header("Idempotency-Key", key), quick("1"), owner)).isEqualTo("409 IDEMPOTENCY_CONFLICT Idempotency-Key");
        assertThat(api.refusal(post(items), quick("1"), owner)).isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
        adjust("DINNER", version(api.day(owner, DAY), "DINNER"));
        assertThat(api.post(items, key, choice("SAVED_MEAL", saved, "1", null), owner).getStatus()).isEqualTo(201);
        assertThat(mealOf(api.day(owner, DAY), "DINNER").path("items")).as("a late repetition does not put it back").isEmpty();
    }

    @Test
    void nothingOfAnotherAccountIsFoundOrCounted() throws Exception {
        Account other = api.account();
        long food = api.food(other, "Dela").path("id").asLong();
        long meal = api.create(MEALS, meal("Dela", item("CUSTOM", food, "1", "1 unidade")), other).path("id").asLong();
        long plan = api.create(PLANS, plan("Dela", "5", planned("LUNCH", choice("CUSTOM", food, "1", "1 unidade"))), other).path("id").asLong();
        long entry = mealOf(api.answer(other, DAY, "LUNCH", "EATEN"), "LUNCH").path("items").get(0).path("id").asLong();
        long water = api.create(DIET + "/days/" + DAY + "/water", "{\"amountMl\":250}", other).path("id").asLong();

        JsonNode mine = api.day(owner, DAY);
        assertThat(mine.path("plan").isNull() && mine.path("intake").path("nutrition").isNull() && mine.path("water").path("totalMl").isNull()).isTrue();
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/plan").header("If-Match", match(0)), "{\"planId\":" + plan + "}", owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(DIET + "/water/" + water), null, owner)).isEqualTo("404 NOT_FOUND");
        for (String item : List.of(choice("CUSTOM", food, "1", "1 unidade"), choice("SAVED_MEAL", meal, "1", null), "{\"itemId\":" + entry + "}")) {
            assertThat(api.refusal(post(DIET + "/days/" + DAY + "/meals/LUNCH/items").header("Idempotency-Key", UUID.randomUUID()), item, owner)).isEqualTo("404 NOT_FOUND");
            assertThat(api.refusal(put(DIET + "/days/" + DAY + "/meals/LUNCH").header("If-Match", match(0)), "{\"items\":[" + item + "]}", owner)).isEqualTo("404 NOT_FOUND");
        }
        assertThat(rows("health_meal_day")).isZero();
        assertThat(eaten(api.day(other, DAY))).isEqualTo(100);
        assertThatThrownBy(() -> db.update("update health_meal_day set plan_chosen=true, plan_id=? where user_id=?", plan + 1_000_000, other.id()))
            .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> db.update("insert into health_meal_day(user_id,day,meal,status,adjusted,detached,plan_chosen,plan_id,version) "
            + "values(?,current_date,'LUNCH','PENDING',false,false,true,?,1)", owner.id(), plan)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void whatThePersonWritesNeverReachesTheLog(CapturedOutput output) throws Exception {
        String secret = "pessoal-" + UUID.randomUUID();
        api.create(PLANS, plan(secret, "5", planned("LUNCH", api.portionOf(owner, secret, "431.7"))), owner);
        api.answer(owner, DAY, "LUNCH", "EATEN");
        api.eat(owner, DAY, "LUNCH", "{\"source\":\"QUICK\",\"name\":\"" + secret + "\",\"nutrition\":{\"kcal\":431.7}}");
        api.send(post(DIET + "/days/" + DAY + "/meals/LUNCH/items").header("Idempotency-Key", UUID.randomUUID()), "{\"source\":\"" + secret + "\"}", owner);
        api.send(post(PLANS).header("Idempotency-Key", UUID.randomUUID()), plan(secret, "9"), owner);
        api.ok(get("/api/v1/health/summary"), null, owner);
        api.ok(get("/api/v1/health/evolution"), null, owner);
        assertThat(output.getAll()).doesNotContain(secret, "431.7");
    }

    /** Friday: 353 kcal in the breakfast, 657 in the lunch and 528 in the snack. */
    private JsonNode specPlan() throws Exception {
        return api.create(PLANS, plan("Sexta", "5", planned("BREAKFAST", api.portionOf(owner, "Café", "353")),
            planned("LUNCH", api.portionOf(owner, "Almoço", "657")), planned("SNACK", api.portionOf(owner, "Lanche", "528"))), owner);
    }

    private String quickless(String kcal) throws Exception { return api.portionOf(owner, "Item", kcal); }

    private JsonNode adjust(String meal, long version, String... items) throws Exception {
        return api.ok(put(DIET + "/days/" + DAY + "/meals/" + meal).header("If-Match", match(version)), "{\"items\":[" + String.join(",", items) + "]}", owner);
    }

    /** Neither an adjustment, an answer nor an unchecking with that version enters, and the foods stay. */
    private void refusesTheOldVersion(String meal, long old, JsonNode current) throws Exception {
        assertThat(api.refusal(put(DIET + "/days/" + DAY + "/meals/" + meal).header("If-Match", match(old)), "{\"items\":[" + quick("30") + "]}", owner))
            .isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(status(DAY, meal, old), "{\"status\":\"PENDING\"}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(mealOf(api.day(owner, DAY), meal)).isEqualTo(mealOf(current, meal));
    }

    private static List<Integer> kcalOf(JsonNode day) { return List.of(kcal(day, "BREAKFAST"), kcal(day, "LUNCH"), kcal(day, "DINNER")); }

    private JsonNode choosePlan(String day, long version, String plan) throws Exception {
        return api.ok(put(DIET + "/days/" + day + "/plan").header("If-Match", match(version)), "{\"planId\":" + plan + "}", owner);
    }

    private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder status(String day, String meal, long version) {
        return put(DIET + "/days/" + day + "/meals/" + meal + "/status").header("If-Match", match(version));
    }

    private long water(String day, int amount) throws Exception {
        return api.create(DIET + "/days/" + day + "/water", "{\"amountMl\":" + amount + "}", owner).path("id").asLong();
    }

    /** Each day of the notice with its meals: "2026-12-18 BREAKFAST LUNCH". */
    private List<String> pending() throws Exception {
        JsonNode notice = api.ok(get(DIET + "/pending-meals"), null, owner);
        List<String> days = notice.path("days").valueStream().map(day -> day.path("date").asString() + " "
            + String.join(" ", day.path("meals").valueStream().map(meal -> meal.path("meal").asString()).toList())).toList();
        assertThat(notice.path("count").asInt()).isEqualTo(days.stream().mapToInt(day -> day.split(" ").length - 1).sum());
        return days;
    }

    private static int eaten(JsonNode day) { return day.path("intake").path("nutrition").path("kcal").asInt(); }

    private static long version(JsonNode day, String meal) { return mealOf(day, meal).path("version").asLong(); }

    private long rows(String table) { return db.queryForObject("select count(*) from " + table + " where user_id=?", Long.class, owner.id()); }

    private long tacoId(int number) { return db.queryForObject("select id from health_food_catalog where source_id = ?", Long.class, number); }
}
