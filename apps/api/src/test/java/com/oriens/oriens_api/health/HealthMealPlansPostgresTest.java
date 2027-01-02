package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #326: the fixed menus, their days of the week and what each past day keeps of them. 25/12/2026 is a Friday. */
@DietTest
class HealthMealPlansPostgresTest {
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay("2026-12-25");
        owner = api.account();
    }

    @Test
    void aPlanAnswersItsFiveMealsWithTheirSums() throws Exception {
        long rice = tacoId(3);
        JsonNode created = api.create(PLANS, plan("Dia de treino", "5,1,1", planned("LUNCH", choice("TACO", rice, "100", null), api.portionOf(owner, "Ovo", "70"))), owner);
        assertThat(created.path("weekdays")).hasToString("[1,5]");
        assertThat(created.path("meals").valueStream().map(meal -> meal.path("meal").asString())).containsExactly("BREAKFAST", "LUNCH", "SNACK", "DINNER", "SUPPER");
        assertThat(created.path("meals").valueStream().map(meal -> meal.path("endsAt").asString())).containsExactly("09:00:00", "14:00:00", "17:30:00", "21:30:00", "23:59:00");
        assertThat(mealOf(created, "BREAKFAST").path("intake").path("nutrition").isNull()).as("nothing is not zero").isTrue();
        JsonNode lunch = mealOf(created, "LUNCH");
        assertThat(lunch.path("intake").path("nutrition").path("kcal").asDouble()).isEqualTo(198.0);
        assertThat(lunch.path("intake").path("missing")).as("the egg only tells its calories").hasToString("[\"PROTEIN\",\"CARBS\",\"FAT\",\"FIBER\"]");
        assertThat(created.path("attributions").valueStream().map(credit -> credit.path("source").asString())).containsExactly("TACO");

        assertThat(api.ok(get(path(created)), null, owner)).isEqualTo(created);
        assertThat(api.ok(get(PLANS), null, owner)).containsExactly(created);
    }

    @Test
    void aDayOfTheWeekChosenAgainLeavesThePlanThatHadIt() throws Exception {
        JsonNode training = lunchPlan(owner, "Treino", "1,3,5", "100");
        JsonNode rest = lunchPlan(owner, "Descanso", "5,6", "200");
        JsonNode left = api.ok(get(path(training)), null, owner);
        assertThat(left.path("weekdays")).hasToString("[1,3]");
        assertThat(left.path("version").asLong()).as("a stale editor would take the day back").isGreaterThan(training.path("version").asLong());
        assertThat(kcal(api.day(owner, "2026-12-25"), "LUNCH")).isEqualTo(200);

        edit(left, plan("Treino", "1,3,6"));
        assertThat(api.ok(get(path(rest)), null, owner).path("weekdays")).hasToString("[5]");
        assertThat(api.day(owner, "2026-12-27").path("plan").isNull()).as("a day without a plan").isTrue();
    }

    /** The lock makes them wait and the unique index is behind it. */
    @Test
    void plansWrittenAtTheSameTimeNeverShareADay() throws Exception {
        JsonNode existing = lunchPlan(owner, "Zero", "7", "100");
        List<Integer> answers = together(6, i -> i == 0
            ? api.send(put(path(existing)).header("If-Match", match(0)), plan("Zero", "2,4,7"), owner).getStatus()
            : api.post(PLANS, UUID.randomUUID().toString(), plan("P" + i, "2,4"), owner).getStatus());
        assertThat(answers).containsOnly(200, 201);
        List<Integer> used = api.ok(get(PLANS), null, owner).valueStream().flatMap(plan -> plan.path("weekdays").valueStream()).map(JsonNode::asInt).toList();
        assertThat(used).containsExactlyInAnyOrder(2, 4, 7);

        assertThatThrownBy(() -> db.update("update health_meal_plan set weekdays='[2,4]' where user_id=? and valid_until is null", owner.id()))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_health_meal_plan_day_");
    }

    /** Friday 18 had the first menu, also in the meal without an answer. */
    @Test
    void anEditIsValidFromTodayOnAndThePastKeepsItsPlan() throws Exception {
        today.setDay("2026-12-11");
        JsonNode plan = lunchPlan(owner, "Sexta", "5", "100");
        today.setDay("2026-12-25");
        JsonNode edited = edit(plan, plan("Sexta nova", "5", planned("LUNCH", api.portionOf(owner, "Outro", "300"))));
        assertThat(edited.path("id")).isEqualTo(plan.path("id"));

        JsonNode past = api.day(owner, "2026-12-18");
        assertThat(kcal(past, "LUNCH")).isEqualTo(100);
        assertThat(past.path("plan").path("name").asString()).isEqualTo("Sexta");
        assertThat(past.path("plan").path("id")).isEqualTo(plan.path("id"));
        assertThat(kcal(api.day(owner, "2026-12-25"), "LUNCH")).isEqualTo(300);
        assertThat(kcal(api.day(owner, "2027-01-01"), "LUNCH")).isEqualTo(300);
        assertThat(api.day(owner, "2026-12-04").path("plan").isNull()).as("before the plan existed").isTrue();

        edit(edited, plan("Sexta nova", "5", planned("LUNCH", api.portionOf(owner, "Mais um", "400"))));
        assertThat(db.queryForObject("select count(*) from health_meal_plan where user_id=?", Long.class, owner.id())).as("one revision a day at most").isEqualTo(2);
        assertThat(kcal(api.day(owner, "2026-12-18"), "LUNCH")).isEqualTo(100);

        today.setDay("2026-12-28");
        lunchPlan(owner, "Tomou a sexta", "5", "500");
        assertThat(kcal(api.day(owner, "2026-12-25"), "LUNCH")).as("losing the day is also a change from then on").isEqualTo(400);
        assertThat(kcal(api.day(owner, "2027-01-01"), "LUNCH")).isEqualTo(500);
    }

    @Test
    void todayTheEditReachesOnlyTheMealsWithoutAnAnswerOrAChange() throws Exception {
        String meals = "BREAKFAST LUNCH SNACK DINNER";
        JsonNode plan = api.create(PLANS, plan("Sexta", "5", allWith(meals, "100")), owner);
        api.answer(owner, "2026-12-25", "BREAKFAST", "EATEN");
        api.answer(owner, "2026-12-25", "LUNCH", "SKIPPED");
        api.eat(owner, "2026-12-25", "SNACK", quick("50"));

        edit(plan, plan("Sexta", "5", allWith(meals, "300")));
        JsonNode day = api.day(owner, "2026-12-25");
        assertThat(List.of(kcal(day, "BREAKFAST"), kcal(day, "LUNCH"), kcal(day, "SNACK"), kcal(day, "DINNER"))).containsExactly(100, 100, 150, 300);
        assertThat(mealOf(day, "SNACK").path("status").asString()).isEqualTo("PENDING");
    }

    @Test
    void aDeletedPlanStaysInTheDaysThatHadIt() throws Exception {
        today.setDay("2026-12-11");
        JsonNode plan = lunchPlan(owner, "Sexta", "5", "100");
        today.setDay("2026-12-25");
        assertThat(api.send(delete(path(plan)).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.ok(get(PLANS), null, owner)).isEmpty();
        assertThat(api.refusal(get(path(plan)), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(path(plan)).header("If-Match", match(1)), plan("A", "5"), owner)).isEqualTo("404 NOT_FOUND");
        assertThat(kcal(api.day(owner, "2026-12-18"), "LUNCH")).isEqualTo(100);
        assertThat(api.day(owner, "2026-12-25").path("plan").isNull()).isTrue();
        assertThat(lunchPlan(owner, "De novo", "5", "200").path("weekdays")).as("its day is free again").hasToString("[5]");
    }

    /** The plan has a copy: a change in the origin does not reach it, and a removal leaves no hole. */
    @Test
    void aPlanKeepsTheFoodAndTheSavedMealThatWereChangedOrDeleted() throws Exception {
        long food = api.food(owner, "Iogurte").path("id").asLong();
        long inMeal = api.food(owner, "Granola").path("id").asLong();
        long meal = api.create(MEALS, meal("Café", item("CUSTOM", inMeal, "2", "1 unidade")), owner).path("id").asLong();
        JsonNode plan = api.create(PLANS, plan("A", "5", planned("BREAKFAST", choice("CUSTOM", food, "1", "1 unidade"), choice("SAVED_MEAL", meal, "1", null))), owner);
        assertThat(kcal(plan, "BREAKFAST")).isEqualTo(300);

        api.ok(put(CUSTOM_FOODS + "/" + food).header("If-Match", match(0)), food("Outro", "1 pote", "900"), owner);
        assertThat(kcal(api.day(owner, "2026-12-25"), "BREAKFAST")).isEqualTo(300);
        assertThat(api.send(delete(CUSTOM_FOODS + "/" + food).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.send(delete(MEALS + "/" + meal).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);

        JsonNode kept = api.ok(get(path(plan)), null, owner);
        JsonNode items = mealOf(kept, "BREAKFAST").path("items");
        assertThat(items.valueStream().map(row -> row.path("name").asString() + " " + row.path("originId"))).containsExactly("Iogurte null", "Café null");
        String same = "{\"itemId\":" + items.get(0).path("id") + ",\"quantity\":3}";
        JsonNode edited = edit(kept, plan("A", "5", planned("SNACK", same)));
        assertThat(kcal(edited, "SNACK")).as("it can still be moved and measured").isEqualTo(300);
        assertThat(kcal(edited, "BREAKFAST")).isZero();
    }

    @Test
    void aStaleVersionIsRefusedAndTheKeyCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString(), body = plan("A", "5");
        assertThat(together(4, i -> api.post(PLANS, key, body, owner).getStatus())).containsOnly(201);
        JsonNode plan = api.ok(get(PLANS), null, owner).get(0);
        assertThat(api.ok(get(PLANS), null, owner)).hasSize(1);
        assertThat(api.post(PLANS, key, plan("B", "5"), owner).getStatus()).isEqualTo(409);

        edit(plan, plan("B", "5"));
        assertThat(api.refusal(put(path(plan)).header("If-Match", match(0)), body, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(delete(path(plan)).header("If-Match", match(0)), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(path(plan)), body, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
    }

    @Test
    void nothingOfAnotherAccountIsFound() throws Exception {
        Account other = api.account();
        long food = api.food(other, "Dela").path("id").asLong();
        long meal = api.create(MEALS, meal("Dela", item("CUSTOM", food, "1", "1 unidade")), other).path("id").asLong();
        JsonNode theirs = lunchPlan(other, "Dela", "5", "100"), mine = lunchPlan(owner, "Meu", "5", "100");
        long theirItem = mealOf(theirs, "LUNCH").path("items").get(0).path("id").asLong();

        assertThat(api.refusal(get(path(theirs)), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(path(theirs)).header("If-Match", match(0)), plan("A", "5"), owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path(theirs)).header("If-Match", match(0)), null, owner)).isEqualTo("404 NOT_FOUND");
        for (String item : List.of(choice("CUSTOM", food, "1", "1 unidade"), choice("SAVED_MEAL", meal, "1", null), "{\"itemId\":" + theirItem + "}")) {
            assertThat(api.refusal(post(PLANS).header("Idempotency-Key", UUID.randomUUID()), plan("A", "5", planned("LUNCH", item)), owner)).isEqualTo("404 NOT_FOUND");
            assertThat(api.refusal(put(path(mine)).header("If-Match", match(0)), plan("A", "5", planned("LUNCH", item)), owner)).isEqualTo("404 NOT_FOUND");
        }
        assertThat(api.ok(get(path(mine)), null, owner)).as("a refused edit changes nothing").isEqualTo(mine);
        assertThat(api.ok(get(path(theirs)), null, other).path("weekdays")).as("each account has its own week").hasToString("[5]");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "{\"name\":\" \",\"weekdays\":[],\"meals\":[]}|400 INVALID_REQUEST name",
        "{\"name\":\"A\",\"weekdays\":[8],\"meals\":[]}|400 INVALID_REQUEST weekdays[0]",
        "{\"name\":\"A\",\"weekdays\":[1]}|400 INVALID_REQUEST meals",
        "{\"name\":\"A\",\"meals\":[{\"meal\":\"LUNCH\",\"items\":[]},{\"meal\":\"LUNCH\",\"items\":[]}]}|400 INVALID_REQUEST meals",
        "{\"name\":\"A\",\"meals\":[{\"meal\":\"LUNCH\",\"items\":[{\"source\":\"QUICK\",\"nutrition\":{\"kcal\":1}}]}]}|400 INVALID_REQUEST source",
        "{\"name\":\"A\",\"meals\":[{\"meal\":\"LUNCH\",\"items\":[{\"source\":\"TACO\",\"originId\":1}]}]}|400 INVALID_REQUEST quantity",
        "{\"name\":\"A\",\"meals\":[{\"meal\":\"LUNCH\",\"items\":[{}]}]}|400 INVALID_REQUEST source"
    })
    void anInvalidPlanIsRefused(String body, String refusal) throws Exception {
        assertThat(api.refusal(post(PLANS).header("Idempotency-Key", UUID.randomUUID()), body, owner)).isEqualTo(refusal);
        assertThat(api.ok(get(PLANS), null, owner)).isEmpty();
    }

    @Test
    void anAccountHasUpToTwentyPlans() throws Exception {
        for (int i = 0; i < 20; i++) api.create(PLANS, plan("P" + i, ""), owner);
        assertThat(api.refusal(post(PLANS).header("Idempotency-Key", UUID.randomUUID()), plan("Mais", ""), owner)).isEqualTo("422 MEAL_PLAN_LIMIT");
    }

    interface Call<T> { T run(int index) throws Exception; }

    static <T> List<T> together(int callers, Call<T> call) throws Exception {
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

    static String quick(String kcal) { return "{\"source\":\"QUICK\",\"nutrition\":{\"kcal\":" + kcal + "}}"; }

    /** The calories of a meal, zero when it has no food. */
    static int kcal(JsonNode day, String meal) { return mealOf(day, meal).path("intake").path("nutrition").path("kcal").asInt(0); }

    /** A plan with one food of these kcal in the lunch. */
    private JsonNode lunchPlan(Account as, String name, String weekdays, String kcal) throws Exception {
        return api.create(PLANS, plan(name, weekdays, planned("LUNCH", api.portionOf(as, name, kcal))), as);
    }

    private String[] allWith(String meals, String kcal) throws Exception {
        String food = api.portionOf(owner, "Item", kcal);
        return java.util.Arrays.stream(meals.split(" ")).map(meal -> planned(meal, food)).toArray(String[]::new);
    }

    private JsonNode edit(JsonNode plan, String body) throws Exception {
        return api.ok(put(path(plan)).header("If-Match", match(plan.path("version").asLong())), body, owner);
    }

    private long tacoId(int number) { return db.queryForObject("select id from health_food_catalog where source_id = ?", Long.class, number); }

    private static String path(JsonNode plan) { return PLANS + "/" + plan.path("id").asLong(); }
}
