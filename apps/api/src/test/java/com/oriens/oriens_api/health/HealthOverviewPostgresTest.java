package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.util.List;

import static com.oriens.oriens_api.health.HealthApi.*;
import static com.oriens.oriens_api.health.HealthMealPlansPostgresTest.quick;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #326: the goals that each day had, the summary and the evolution. 25/12/2026 is a Friday. */
@DietTest
class HealthOverviewPostgresTest {
    private static final String SUMMARY = "/api/v1/health/summary", EVOLUTION = "/api/v1/health/evolution";

    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory factory;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay("2026-12-25");
        owner = api.account();
    }

    @Test
    void anAccountWithoutDataHasNothingInsteadOfZeros() throws Exception {
        JsonNode summary = api.ok(get(SUMMARY), null, owner);
        assertThat(summary.path("days").valueStream().map(day -> day.path("date").asString()).toList()).hasSize(7).startsWith("2026-12-19").endsWith("2026-12-25");
        for (JsonNode day : summary.path("days"))
            for (String field : List.of("/intake/nutrition", "/waterMl", "/trendKg", "/goal", "/progress/workoutPercent", "/progress/proteinPercent", "/progress/scorePercent"))
                assertThat(day.at(field).isNull()).as(field).isTrue();
        assertThat(summary.path("nextWorkout").isNull() && summary.path("latestWeight").isNull()).isTrue();
        assertThat(summary.path("weeklyPace").path("status").asString()).isEqualTo("INSUFFICIENT_DATA");
        assertThat(summary.path("recovery").path("muscles")).hasSize(10);
        assertThat(summary.path("average").toString()).isEqualTo("{\"days\":6,\"loggedDays\":0,\"nutrition\":null,\"missing\":[]}");

        JsonNode evolution = evolution("2026-12-24", "2026-12-25");
        assertThat(evolution.path("points")).hasSize(2);
        for (String field : List.of("weightKg", "trendKg", "goalKcal", "waterMl", "volumeKg"))
            assertThat(evolution.path("points").get(0).path(field).isNull()).as(field).isTrue();
        assertThat(evolution.path("goals").size() + evolution.path("sessions").size() + evolution.path("exercises").size() + evolution.path("records").size()).isZero();
        assertThat(evolution.at("/weight/changeKg").isNull()).isTrue();
    }

    /** Two edits on the 20th leave the last one, and no edit changes the days before it. */
    @Test
    void eachDayHasTheGoalInForceOnIt() throws Exception {
        today.setDay("2026-12-10");
        api.save(owner, 0, profile("80", 2000));
        today.setDay("2026-12-20");
        api.save(owner, 1, profile("90", 2400));
        api.save(owner, 2, profile("90", 2500));
        today.setDay("2026-12-25");

        assertThat(db.queryForList("select kcal from health_daily_goal where user_id=? order by starts_on", Integer.class, owner.id())).containsExactly(2000, 2500);
        JsonNode evolution = evolution("2026-12-08", "2026-12-25");
        List<String> goals = evolution.path("points").valueStream().map(point -> point.path("goalKcal").toString()).toList();
        assertThat(goals.subList(0, 2)).as("before the first goal").containsOnly("null");
        assertThat(goals.subList(2, 12)).containsOnly("2000");
        assertThat(goals.subList(12, 18)).containsOnly("2500");
        assertThat(evolution.path("goals").valueStream().map(goal -> goal.path("startsOn").asString() + " " + goal.path("proteinG").asInt() + " " + goal.path("waterMl").asInt()))
            .containsExactly("2026-12-10 160 3000", "2026-12-20 162 3000");
        assertThat(api.day(owner, "2026-12-19").path("goal").path("kcal").asInt()).isEqualTo(2000);
        assertThat(api.day(owner, "2026-12-09").path("goal").isNull()).isTrue();
        assertThat(api.ok(get(SUMMARY), null, owner).path("days").valueStream().map(day -> day.at("/goal/kcal").asInt())).containsExactly(2000, 2500, 2500, 2500, 2500, 2500, 2500);
    }

    /** A profile from before the history has no row: its plan is valid from the day it was calculated, and an edit keeps it. */
    @Test
    void aProfileFromBeforeTheHistoryKeepsItsGoals() throws Exception {
        today.setDay("2026-12-10");
        api.save(owner, 0, profile("80", 2000));
        db.update("delete from health_daily_goal where user_id=?", owner.id());
        today.setDay("2026-12-25");
        assertThat(api.day(owner, "2026-12-09").path("goal").isNull()).isTrue();
        assertThat(api.day(owner, "2026-12-15").path("goal").path("kcal").asInt()).isEqualTo(2000);
        assertThat(db.queryForObject("select count(*) from health_daily_goal where user_id=?", Long.class, owner.id())).as("reading writes nothing").isZero();

        api.save(owner, 1, profile("90", 2400));
        assertThat(api.day(owner, "2026-12-24").path("goal").path("kcal").asInt()).isEqualTo(2000);
        assertThat(api.day(owner, "2026-12-25").path("goal").path("kcal").asInt()).isEqualTo(2400);
    }

    /** 2,000 and 2,200 are 2,100: the 23rd has no record, the 24th only a skipped and a pending meal, and today is not over. */
    @Test
    void theAverageOnlyHasTheDaysThatAreOverAndHaveAConfirmedMeal() throws Exception {
        api.eat(owner, "2026-12-21", "LUNCH", "{\"source\":\"QUICK\",\"nutrition\":{\"kcal\":2000,\"proteinG\":100}}");
        api.eat(owner, "2026-12-22", "LUNCH", quick("2200"));
        api.eat(owner, "2026-12-24", "LUNCH", quick("900"));
        api.answer(owner, "2026-12-24", "LUNCH", "SKIPPED");
        api.eat(owner, "2026-12-24", "DINNER", quick("900"));
        api.answer(owner, "2026-12-24", "DINNER", "PENDING");
        api.eat(owner, "2026-12-25", "LUNCH", quick("100"));

        JsonNode evolution = evolution("2026-12-21", "2026-12-25");
        for (JsonNode average : List.of(evolution.path("average"), api.ok(get(SUMMARY), null, owner).path("average"))) {
            assertThat(average.path("loggedDays").asInt()).isEqualTo(2);
            assertThat(average.at("/nutrition/kcal").asDouble()).isEqualTo(2100);
            assertThat(average.at("/nutrition/proteinG").asDouble()).as("only the day that tells it").isEqualTo(100);
            assertThat(average.at("/nutrition/fatG").isNull()).isTrue();
            assertThat(average.path("missing")).hasToString("[\"PROTEIN\",\"CARBS\",\"FAT\",\"FIBER\"]");
        }
        assertThat(evolution.path("average").path("days").asInt()).isEqualTo(4);
        assertThat(evolution.path("points").valueStream().map(point -> point.at("/intake/nutrition/kcal").toString().replaceAll("\\.0$", "")))
            .containsExactly("2000", "2200", "", "", "100");
    }

    /** Goals of 160 g and 3,000 ml: 80 g and 1,500 ml are half of each. */
    @Test
    void theProgressOfADayCountsTheWorkoutOnlyWhenThereIsOne() throws Exception {
        today.setDay("2026-12-23");
        api.save(owner, 0, profile("80", 2000));
        api.eat(owner, "2026-12-23", "LUNCH", "{\"source\":\"QUICK\",\"nutrition\":{\"kcal\":500,\"proteinG\":80}}");
        api.create(DIET + "/days/2026-12-23/water", "{\"amountMl\":1500}", owner);
        today.setDay("2026-12-24");
        JsonNode done = api.free(owner, "CATALOG " + api.catalog("supino reto"));
        api.did(owner, done, 0, 0, "80", 8);
        api.finish(owner, done);
        today.setDay("2026-12-25");
        JsonNode current = api.free(owner, "CATALOG " + api.catalog("supino reto"));
        api.did(owner, current, 0, 0, "80", 8);

        JsonNode days = api.ok(get(SUMMARY), null, owner).path("days");
        assertThat(days.get(4).path("progress")).hasToString("{\"workoutPercent\":null,\"proteinPercent\":50,\"waterPercent\":50,\"scorePercent\":50}");
        assertThat(days.get(5).path("progress")).hasToString("{\"workoutPercent\":100,\"proteinPercent\":null,\"waterPercent\":null,\"scorePercent\":33}");
        assertThat(days.get(6).path("progress")).as("1 of 3 sets").hasToString("{\"workoutPercent\":33,\"proteinPercent\":null,\"waterPercent\":null,\"scorePercent\":11}");
        assertThat(days.get(6).at("/workouts/0/status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(evolution("2026-12-23", "2026-12-25").path("sessions")).as("the evolution waits for the end").hasSize(1);
    }

    @Test
    void theWorkoutPlannedForTodayIsNextAndStartsAtZero() throws Exception {
        long bench = api.catalog("supino reto");
        api.create(ROUTINES, routine("FIXED_DAYS", "[5]", bench), owner);
        JsonNode summary = api.ok(get(SUMMARY), null, owner);
        assertThat(summary.path("nextWorkout").path("day").asString()).isEqualTo("2026-12-25");
        assertThat(summary.path("nextWorkout").path("sets").asInt()).isEqualTo(4);
        assertThat(summary.path("days").get(6).at("/progress/workoutPercent").asInt(-1)).isZero();
        api.create(ROUTINES, routine("SEQUENTIAL", "[]", bench), owner);
        summary = api.ok(get(SUMMARY), null, owner);
        assertThat(summary.path("nextWorkout").path("day").isNull()).isTrue();
        assertThat(summary.path("days").get(6).at("/progress/workoutPercent").isNull()).as("a rotation has no day to miss").isTrue();
    }

    /** The spec: 80 kg × 8 is an estimated 101.3 kg. 23:30 on the 20th in Recife is already the 21st in UTC. */
    @Test
    void theEvolutionPutsEverySeriesOnTheSameDates() throws Exception {
        Account other = api.account();
        api.weigh(other, "100", "2026-12-20");
        api.eat(other, "2026-12-20", "LUNCH", quick("9999"));
        String bench = "CATALOG " + api.catalog("supino reto");
        today.set("2026-12-21T02:30:00Z");
        workout(bench, "77.5", 8);
        api.weigh(owner, "80", "2026-12-20");
        today.setDay("2026-12-23");
        workout(bench, "80", 8);
        api.weigh(owner, "81", "2026-12-23");
        api.eat(owner, "2026-12-23", "LUNCH", quick("700"));
        api.create(DIET + "/days/2026-12-23/water", "{\"amountMl\":500}", owner);
        today.setDay("2026-12-25");

        JsonNode evolution = evolution("2026-12-19", "2026-12-25");
        List<JsonNode> points = evolution.path("points").valueStream().toList();
        assertThat(points.stream().map(point -> point.path("date").asString())).containsExactly("2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25");
        assertThat(points.get(0).path("trendKg").isNull() && points.get(0).path("volumeKg").isNull()).isTrue();
        assertThat(points.get(1).path("volumeKg").asDouble()).as("the day in Recife").isEqualTo(620);
        assertThat(points.get(1).path("intake").path("nutrition").isNull()).as("the other account").isTrue();
        assertThat(points.get(3).path("weightKg").isNull()).isTrue();
        assertThat(points.get(3).path("trendKg").asDouble()).isEqualTo(80);
        assertThat(points.get(4).path("volumeKg").asDouble()).isEqualTo(640);
        assertThat(points.get(4).at("/intake/nutrition/kcal").asInt() + points.get(4).path("waterMl").asInt()).isEqualTo(1200);

        JsonNode exercise = evolution.path("exercises").get(0);
        assertThat(exercise.path("sessions").valueStream().map(row -> row.path("date").asString() + " " + row.path("estimatedOneRepMaxKg").asDouble()))
            .containsExactly("2026-12-20 98.2", "2026-12-23 101.3");
        assertThat(exercise.at("/best/estimatedOneRepMaxKg").asDouble()).isEqualTo(101.3);
        assertThat(evolution.path("records")).as("the first time beats nothing").hasSize(1);
        assertThat(evolution.at("/records/0/date").asString() + " " + evolution.at("/records/0/record/record/type").asString()).isEqualTo("2026-12-23 WEIGHT");
        JsonNode chest = evolution.path("muscles").get(0);
        assertThat(chest.path("muscle").asString() + " " + chest.path("primarySets").asInt() + " " + chest.path("equivalentSets").asDouble()).isEqualTo("CHEST 2 2.0");
        assertThat(evolution.path("muscles").valueStream().filter(row -> row.path("muscle").asString().equals("TRICEPS")).findFirst().orElseThrow().path("equivalentSets").asDouble()).isEqualTo(1);
        assertThat(evolution("2026-12-20", "2026-12-25").at("/weight/changeKg").asDouble()).isEqualTo(0.27);
        assertThat(evolution("2026-12-21", "2026-12-22").path("exercises")).isEmpty();
    }

    /** The name in a record is a copy of that day, so only the source and the id say which exercise it was. */
    @Test
    void eachRecordSaysWhichExerciseItIsOf() throws Exception {
        long catalog = api.catalog("supino reto");
        String name = api.ok(get(EXERCISES).param("q", "supino reto"), null, owner).path("content").get(0).path("name").asString();
        long renamed = api.exercise(owner, "Meu agachamento", "QUADS", "BARBELL").path("id").asLong();
        long sameName = api.exercise(owner, name, "CHEST", "MACHINE").path("id").asLong();
        Account other = api.account();
        long theirs = api.exercise(other, "Meu agachamento", "QUADS", "BARBELL").path("id").asLong();
        List<String> exercises = List.of("CATALOG " + catalog, "CUSTOM " + renamed, "CUSTOM " + sameName);
        for (String day : List.of("2026-12-21", "2026-12-23")) {
            today.setDay(day);
            String kg = day.endsWith("21") ? "60" : "70";
            for (String exercise : exercises) workout(owner, exercise, kg, 8);
            workout(other, "CUSTOM " + theirs, kg, 8);
            workout(other, "CATALOG " + catalog, kg, 8);
        }
        String edited = "{\"name\":\"Agachamento da garagem\",\"primaryMuscle\":\"QUADS\",\"equipment\":\"BARBELL\"}";
        api.ok(put(CUSTOM + "/" + renamed).header("If-Match", match(0)), edited, owner);
        today.setDay("2026-12-25");
        workout(owner, "CUSTOM " + renamed, "80", 8);
        assertThat(api.send(delete(CUSTOM + "/" + sameName).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);

        JsonNode evolution = evolution("2026-12-19", "2026-12-25");
        assertThat(evolution.path("records").valueStream().map(row -> row.path("source").asString() + " " + row.path("id").asLong() + " " + row.at("/record/exerciseName").asString()))
            .containsExactlyInAnyOrder("CATALOG " + catalog + " " + name, "CUSTOM " + renamed + " Meu agachamento", "CUSTOM " + renamed + " Agachamento da garagem",
                "CUSTOM " + sameName + " " + name);
        assertThat(evolution.path("exercises").valueStream().map(row -> row.at("/exercise/source").asString() + " " + row.at("/exercise/id").asLong()))
            .as("the same pair in both, also for the one that was deleted").containsExactlyInAnyOrderElementsOf(exercises);
        JsonNode others = api.ok(period("2026-12-19", "2026-12-25"), null, other);
        assertThat(others.path("records").valueStream().map(row -> row.path("source").asString() + " " + row.path("id").asLong()))
            .containsExactlyInAnyOrder("CUSTOM " + theirs, "CATALOG " + catalog);
    }

    @ParameterizedTest
    @CsvSource({"2025-12-25,2026-12-25,", "2025-12-24,2026-12-25,400 INVALID_REQUEST startDate", "2026-12-26,2026-12-25,400 INVALID_REQUEST startDate",
        "2026-12-26,2026-12-27,400 INVALID_REQUEST startDate", "2026-12-25,2027-01-10,", "x,2026-12-25,400 INVALID_REQUEST"})
    void aPeriodHasUpToOneYearAndEndsToday(String start, String end, String refusal) throws Exception {
        if (refusal != null) assertThat(api.refusal(period(start, end), null, owner)).startsWith(refusal);
        else assertThat(evolution(start, end).path("endDate").asString()).isEqualTo("2026-12-25");
    }

    /** One year of an account that records everything, against one with a few days: the same number of queries. */
    @Test
    void aYearOfRecordsNeedsNoMoreQueriesThanAWeek() throws Exception {
        long bench = api.catalog("supino reto");
        api.create(ROUTINES, routine("FIXED_DAYS", "[5]", bench), owner);
        api.create(PLANS, plan("Sexta", "5", planned("LUNCH", api.portionOf(owner, "Almoço", "657"))), owner);
        api.save(owner, 0, profile("80", 2000));
        fill(owner, 4);
        List<MockHttpServletRequestBuilder> reads = List.of(get(SUMMARY), period("2025-12-25", "2026-12-25"), get(DIET + "/days/2026-12-24"), get(DIET + "/pending-meals"), get(PLANS));
        List<Long> few = reads.stream().map(this::statements).toList();

        for (int day = 1; day <= 4; day++) api.create(PLANS, plan("P" + day, "" + day, planned("LUNCH", api.portionOf(owner, "Item", "100"))), owner);
        for (String table : List.of("health_nutrition_entry", "health_meal_day", "health_water_log", "health_weight_log", "health_workout_session"))
            db.update("delete from " + table + " where user_id=?", owner.id());
        fill(owner, 366);
        assertThat(db.queryForObject("select count(*) from health_nutrition_entry where user_id=?", Long.class, owner.id())).isEqualTo(366 * 4 * 3);
        List<MockHttpServletRequestBuilder> again = List.of(get(SUMMARY), period("2025-12-25", "2026-12-25"), get(DIET + "/days/2026-12-24"), get(DIET + "/pending-meals"), get(PLANS));
        assertThat(again.stream().map(this::statements).toList()).isEqualTo(few);
    }

    /** Four meals of three items, water, a weighing and, on four days a week, a workout of six exercises with four sets. */
    private void fill(Account as, int days) {
        long user = as.id();
        db.update("insert into health_meal_day(user_id,day,meal,status,adjusted,detached,plan_chosen,version) select ?, date '2026-12-25' - d, m, 'EATEN', false, true, false, 1 "
            + "from generate_series(0, ? - 1) d, unnest(array['BREAKFAST','LUNCH','SNACK','DINNER']) m", user, days);
        db.update("insert into health_nutrition_entry(user_id,meal_day_id,position,source,taco_food_id,name,unit,quantity,kcal,protein_g,carbs_g,fat_g,fiber_g,"
            + "base_kcal,base_protein_g,base_carbs_g,base_fat_g,base_fiber_g,missing,credits) select ?, id, p, 'TACO', (select min(id) from health_food_catalog), 'Item', 'G', 150, "
            + "180, 12, 20, 5, 3, 120, 8, 13.3, 3.3, 2, '[]', '[\"TACO\"]' from health_meal_day, generate_series(0, 2) p where user_id = ?", user, user);
        db.update("insert into health_water_log(user_id,day,amount_ml,created_at) select ?, date '2026-12-25' - d, 500, now() from generate_series(0, ? - 1) d, generate_series(1, 5)", user, days);
        db.update("insert into health_weight_log(user_id,weighed_on,weight_kg,created_at) select ?, date '2026-12-25' - d, 80 + d % 7 / 10.0, now() from generate_series(0, ? - 1) d "
            + "on conflict do nothing", user, days);
        db.update("insert into health_workout_session(user_id,name,status,started_at,finished_at) select ?, 'Treino', 'FINISHED', t, t + interval '1 hour' "
            + "from (select timestamptz '2026-12-25 12:00Z' - make_interval(days => d) t from generate_series(0, ? - 1) d where d % 7 < 4 order by d desc) s", user, days);
        db.update("insert into health_session_exercise(user_id,session_id,position,catalog_exercise_id,name,primary_muscle,secondary_muscles,equipment) "
            + "select ?, s.id, p, (select id from health_exercise_catalog order by id offset (s.id % 4) * 6 + p limit 1), 'Exercício ' || p, 'CHEST', '[\"TRICEPS\"]', 'BARBELL' "
            + "from health_workout_session s, generate_series(0, 5) p where s.user_id = ?", user, user);
        db.update("insert into health_workout_set(user_id,session_exercise_id,position,type,weight_kg,reps,completed_at) select ?, e.id, p, 'WORKING', 40 + e.id % 50, 8 + p, s.started_at "
            + "from health_session_exercise e join health_workout_session s on s.id = e.session_id, generate_series(0, 3) p where e.user_id = ?", user, user);
    }

    private long statements(MockHttpServletRequestBuilder request) {
        Statistics statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        try {
            api.ok(request, null, owner);
        } catch (Exception e) {
            throw new AssertionError(e);
        }
        assertThat(statistics.getPrepareStatementCount()).isPositive();
        return statistics.getPrepareStatementCount();
    }

    private void workout(String exercise, String kg, int reps) throws Exception { workout(owner, exercise, kg, reps); }

    private void workout(Account as, String exercise, String kg, int reps) throws Exception {
        JsonNode session = api.free(as, exercise);
        api.did(as, session, 0, 0, kg, reps);
        api.finish(as, session);
    }

    private JsonNode evolution(String start, String end) throws Exception { return api.ok(period(start, end), null, owner); }

    private static MockHttpServletRequestBuilder period(String start, String end) { return get(EVOLUTION).param("startDate", start).param("endDate", end); }

    private static String routine(String mode, String weekdays, long exercise) {
        return "{\"name\":\"R\",\"mode\":\"" + mode + "\",\"workouts\":[{\"name\":\"Peito\",\"weekdays\":" + weekdays + ",\"exercises\":[{\"exercise\":{\"source\":\"CATALOG\",\"id\":" + exercise
            + "},\"sets\":4,\"repsMin\":8,\"repsMax\":10}]}]}";
    }

    /** 1.80 m, so 80 kg is under the BMI of 25 and has 160 g of protein. */
    private static String profile(String kg, int kcal) {
        return "{\"sex\":\"MALE\",\"birthDate\":\"1996-06-15\",\"heightCm\":180,\"activityLevel\":\"MODERATE\",\"goal\":\"MAINTAIN\",\"manualKcal\":" + kcal + ",\"weightKg\":" + kg + "}";
    }
}
