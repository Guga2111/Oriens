package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.health.web.WorkoutCommands;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #332: the progression of a routine and what it suggests in the session, over the HTTP API. */
@DietTest
class HealthProgressionPostgresTest {
    private static final String DOUBLE = "'progression':{'rule':'DOUBLE'}";
    private static final String SUMMARY = "/api/v1/health/summary", EVOLUTION = "/api/v1/health/evolution";
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Autowired EntityManagerFactory factory;
    private Account owner;
    private String bench, squat;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        bench = "CATALOG " + api.catalog("supino reto com barra");
        squat = "CATALOG " + api.catalog("agachamento livre com barra");
    }

    /** Without history, going up and holding, while the sets keep coming from the last time and from the person. */
    @Test
    void theSuggestionComesBesideTheSetsAndNeverChangesThem() throws Exception {
        JsonNode routine = api.create(ROUTINES, routineOf(planned(bench, 3, 8, 10, DOUBLE), planned(squat, 3, 8, 8, "")), owner);
        assertThat(routine.at("/workouts/0/exercises/0/progression").toString()).isEqualTo("{\"rule\":\"DOUBLE\",\"stepKg\":2.5,\"minRir\":1}");
        assertThat(routine.at("/workouts/0/exercises/1/progression").isNull()).isTrue();

        JsonNode first = api.startOf(owner, routine);
        assertThat(suggestion(first)).isEqualTo("NO_HISTORY  NO_HISTORY");
        assertThat(first.at("/exercises/0/sets/0/weightKg").isNull()).isTrue();
        assertThat(first.at("/exercises/1/suggestion").isNull() && first.at("/exercises/1/progression").isNull()).isTrue();
        api.ok(write(first, first.at("/exercises/0/sets/0")), done("WARMUP", "30", 3), owner);
        for (int i = 1; i < 3; i++) api.did(owner, first, 0, i, "60", 10);
        api.create(at(first) + "/exercises/" + first.at("/exercises/0/id") + "/sets", done("WORKING", "60", 10), owner);
        api.create(at(first) + "/exercises/" + first.at("/exercises/0/id") + "/sets", done("WORKING", "40", 3), owner);
        assertThat(suggestion(api.session(owner, first))).as("the sets of now are not history").isEqualTo("NO_HISTORY  NO_HISTORY");
        api.finish(owner, first);

        JsonNode second = api.startOf(owner, routine);
        assertThat(suggestion(second)).as("neither the warm-up nor the fourth set count").isEqualTo("PROGRESS 62.5x8 62.5x8 62.5x8 TARGET_REACHED");
        assertThat(second.at("/exercises/0/sets/0/weightKg").asDouble()).as("filled from the last time").isEqualTo(60);
        api.did(owner, second, 0, 0, "61", 9);
        api.did(owner, second, 0, 1, "60", 7);
        JsonNode during = api.session(owner, second);
        assertThat(during.at("/exercises/0/suggestion")).isEqualTo(second.at("/exercises/0/suggestion"));
        assertThat(during.at("/exercises/0/sets/0/weightKg").asDouble()).isEqualTo(61);
        api.finish(owner, second);

        JsonNode third = api.startOf(owner, routine);
        assertThat(suggestion(third)).isEqualTo("HOLD 61x10 60x8 60x8 MISSING_SETS");
        assertThat(third.at("/exercises/0/suggestion/reason/doneSets").asInt() + "/" + third.at("/exercises/0/suggestion/reason/plannedSets").asInt()).isEqualTo("2/3");
    }

    @Test
    void theLinearRuleGoesUpFromTheBottomOfTheRange() throws Exception {
        JsonNode routine = api.create(ROUTINES, routineOf(planned(bench, 1, 8, 12, "'progression':{'rule':'LINEAR','stepKg':1.25,'minRir':0}")), owner);
        JsonNode session = api.startOf(owner, routine);
        api.ok(write(session, session.at("/exercises/0/sets/0")), done("FAILURE", "70", 8), owner);
        api.finish(owner, session);
        assertThat(suggestion(api.startOf(owner, routine))).isEqualTo("PROGRESS 71.25x8 TARGET_REACHED");
    }

    @Test
    void theSessionKeepsTheProgressionItStartedWith() throws Exception {
        JsonNode routine = api.create(ROUTINES, routineOf(planned(bench, 1, 8, 10, DOUBLE)), owner);
        JsonNode session = api.startOf(owner, routine);
        api.did(owner, session, 0, 0, "60", 10);
        api.finish(owner, session);
        JsonNode open = api.startOf(owner, routine);
        JsonNode edited = api.ok(put(path(routine)).header("If-Match", match(routine.path("version").asLong())), routineOf(planned(bench, 4, 5, 6, "")), owner);
        assertThat(edited.at("/workouts/0/exercises/0/progression").isNull()).as("absent in an edit, it is removed").isTrue();
        assertThat(api.session(owner, open).path("exercises")).isEqualTo(open.path("exercises"));
    }

    @Test
    void anExerciseChosenDuringTheWorkoutHasNoSuggestion() throws Exception {
        JsonNode routine = api.create(ROUTINES, routineOf(planned(bench, 2, 8, 10, DOUBLE)), owner);
        JsonNode session = api.startOf(owner, routine);
        api.did(owner, session, 0, 0, "60", 10);
        JsonNode swapped = api.now(owner, session, put(at(session) + "/exercises/" + session.at("/exercises/0/id")), "{\"exercise\":" + choice(squat) + "}");
        assertThat(swapped.at("/exercises/0/progression/rule").asString()).as("the original keeps its own").isEqualTo("DOUBLE");
        assertThat(swapped.at("/exercises/1/progression").isNull() && swapped.at("/exercises/1/suggestion").isNull()).isTrue();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "'progression':{}                                      | progression.rule",
        "'progression':{'rule':'OTHER'}                        |",
        "'progression':{'rule':'LINEAR','stepKg':0.4}          | progression.stepKg",
        "'progression':{'rule':'LINEAR','stepKg':20.5}         | progression.stepKg",
        "'progression':{'rule':'LINEAR','stepKg':1.255}        | progression.stepKg",
        "'progression':{'rule':'LINEAR','minRir':4}            | progression.minRir",
        "'progression':{'rule':'LINEAR','minRir':-1}           | progression.minRir",
        "'dropSet':{'drops':1}                                 | dropSet.sets",
        "'dropSet':{'sets':'LAST'}                             | dropSet.drops",
        "'dropSet':{'sets':'ALL','drops':4}                    | dropSet.drops",
        "'superset':0                                          | superset",
        "'superset':51                                         | superset",
    })
    void anInvalidMethodIsRefused(String methods, String field) throws Exception {
        String refusal = "400 INVALID_REQUEST" + (field == null ? "" : " workouts[0].exercises[0]." + field);
        assertThat(api.refusal(post(ROUTINES).header("Idempotency-Key", key()), routineOf(planned(bench, 3, 8, 10, methods.strip())), owner)).isEqualTo(refusal);
        assertThat(api.ok(get(ROUTINES), null, owner)).isEmpty();
    }

    @Test
    void theMethodsAreGuardedLikeTheRestOfTheRoutine() throws Exception {
        String body = routineOf(planned(bench, 3, 8, 10, DOUBLE + ",'superset':1"), planned(squat, 3, 8, 10, "'dropSet':{'sets':'LAST','drops':2},'superset':1")), key = key();
        JsonNode routine = api.read(api.post(ROUTINES, key, body, owner));
        assertThat(api.read(api.post(ROUTINES, key, body, owner))).as("repeated").isEqualTo(routine);
        assertThat(api.ok(get(ROUTINES), null, owner)).hasSize(1);
        assertThat(api.refusal(post(ROUTINES).header("Idempotency-Key", key), body.replace("DOUBLE", "LINEAR"), owner)).startsWith("409 IDEMPOTENCY_CONFLICT");

        Account other = api.account();
        for (var attempt : List.of(get(path(routine)), put(path(routine)), delete(path(routine))))
            assertThat(api.refusal(attempt.header("If-Match", match(routine.path("version").asLong())), body, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(SESSIONS).header("Idempotency-Key", key()), "{\"workoutId\":" + routine.at("/workouts/0/id") + "}", other)).isEqualTo("404 NOT_FOUND");
        JsonNode edited = api.ok(put(path(routine)).header("If-Match", match(routine.path("version").asLong())), body.replace("DOUBLE", "LINEAR"), owner);
        assertThat(api.refusal(put(path(routine)).header("If-Match", match(routine.path("version").asLong())), body, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.ok(get(path(routine)), null, owner)).isEqualTo(edited);
        assertThat(edited.at("/workouts/0/exercises/1/dropSet").toString()).isEqualTo("{\"sets\":\"LAST\",\"drops\":2}");
    }

    /** The key of a creation guards the hash of its body: one sent before the upgrade must still be the same after it. */
    @Test
    void aBodyWithoutTheMethodsIsReadAsBeforeThem() throws Exception {
        String routine = routineOf(planned(bench, 3, 8, 10, "")), set = done("WORKING", "80", 8);
        assertThat(json.writeValueAsString(json.readValue(routine, WorkoutCommands.RoutineInput.class))).doesNotContain("progression", "dropSet", "superset");
        assertThat(json.writeValueAsString(json.readValue(set, WorkoutCommands.SetInput.class))).doesNotContain("drops");
    }

    /**
     * Rows written without naming any new column, as the previous version does, against the same workouts in a routine
     * with a progression and a superset: every number of the workouts is the same.
     */
    @Test
    void theMethodsChangeNoNumberOfTheWorkouts() throws Exception {
        Account plain = api.account(), before = api.account();
        for (String day : List.of("2026-12-22", "2026-12-24")) {
            today.setDay(day);
            String kg = day.endsWith("22") ? "60" : "62.5";
            for (Account as : List.of(owner, plain)) {
                String methods = as == owner ? DOUBLE + ",'superset':1" : "";
                JsonNode session = api.startOf(as, api.create(ROUTINES, routineOf(planned(bench, 3, 8, 10, methods), planned(squat, 3, 8, 10, methods)), as));
                api.ok(write(session, session.at("/exercises/0/sets/0")), done("WARMUP", "30", 10), as);
                api.did(as, session, 0, 1, kg, 10);
                api.ok(write(session, session.at("/exercises/0/sets/2")), done("FAILURE", kg, 8), as);
                api.did(as, session, 1, 0, "100", 5);
                api.finish(as, session);
            }
        }
        copyAsThePreviousVersion(plain, before);
        today.setDay("2026-12-25");
        JsonNode expected = numbers(before);
        assertThat(expected.at("/evolution/records")).isNotEmpty();
        assertThat(expected.at("/evolution/points").valueStream().filter(p -> !p.path("volumeKg").isNull()).map(p -> p.path("volumeKg").asDouble()))
            .containsExactly(60 * 18 + 500.0, 62.5 * 18 + 500);
        assertThat(numbers(plain)).isEqualTo(expected);
        assertThat(numbers(owner)).isEqualTo(expected);

        JsonNode old = api.ok(get(SESSIONS), null, before).path("content").get(0);
        JsonNode read = api.session(before, old);
        assertThat(read.path("exercises")).hasSize(2).allSatisfy(e -> {
            for (String field : List.of("progression", "superset", "suggestion")) assertThat(e.path(field).isNull()).as(field).isTrue();
            assertThat(e.path("sets")).allSatisfy(set -> assertThat(set.path("drops")).isEmpty());
        });
    }

    @Test
    void oneExerciseOrThirtyReadInTheSameNumberOfQueries() throws Exception {
        List<String> library = new ArrayList<>();
        api.ok(get(EXERCISES).param("size", "30"), null, owner).path("content").forEach(e -> library.add("CATALOG " + e.path("id")));
        List<List<Long>> counts = new ArrayList<>();
        for (int exercises : List.of(1, 30)) {
            Account as = api.account();
            String methods = DOUBLE + ",'dropSet':{'sets':'ALL','drops':2}" + (exercises == 1 ? "" : ",'superset':1");
            JsonNode routine = api.create(ROUTINES, routineOf(IntStream.range(0, exercises).mapToObj(i -> planned(library.get(i), 2, 8, 10, methods)).toArray(String[]::new)), as);
            JsonNode session = api.startOf(as, routine);
            for (int e = 0; e < exercises; e++) api.did(as, session, e, 0, "50", 10);
            api.finish(as, session);
            JsonNode open = api.startOf(as, routine);
            assertThat(open.path("exercises")).hasSize(exercises).allSatisfy(e -> assertThat(e.at("/suggestion/outcome").asString()).isEqualTo("HOLD"));
            counts.add(List.of(queries(as, SESSIONS + "/current"), queries(as, path(routine)), queries(as, SESSIONS)));
        }
        assertThat(counts.getLast()).isEqualTo(counts.getFirst());
        assertThat(counts.getFirst()).allMatch(count -> count > 0 && count <= 12);
    }

    /** The finished sessions of one account in the other, with the columns that V34 had. */
    private void copyAsThePreviousVersion(Account from, Account to) {
        db.update("insert into health_workout_session(user_id,name,status,started_at,finished_at) "
            + "select ?,name,status,started_at,finished_at from health_workout_session where user_id=? order by id", to.id(), from.id());
        String same = " join health_workout_session s on s.id=e.session_id join health_workout_session t on t.started_at=s.started_at and t.user_id=" + to.id();
        db.update("insert into health_session_exercise(user_id,session_id,position,catalog_exercise_id,name,primary_muscle,secondary_muscles,equipment,reps_min,reps_max) "
            + "select ?,t.id,e.position,e.catalog_exercise_id,e.name,e.primary_muscle,e.secondary_muscles,e.equipment,e.reps_min,e.reps_max "
            + "from health_session_exercise e" + same + " where e.user_id=? order by e.id", to.id(), from.id());
        db.update("insert into health_workout_set(user_id,session_exercise_id,position,type,weight_kg,reps,rir,completed_at) "
            + "select ?,x.id,w.position,w.type,w.weight_kg,w.reps,w.rir,w.completed_at from health_workout_set w join health_session_exercise e on e.id=w.session_exercise_id"
            + same + " join health_session_exercise x on x.session_id=t.id and x.position=e.position where w.user_id=? order by w.id", to.id(), from.id());
    }

    /** Everything that the workouts are worth, without the ids. */
    private JsonNode numbers(Account as) throws Exception {
        JsonNode evolution = api.ok(get(EVOLUTION).param("startDate", "2026-12-20"), null, as);
        var all = json.createObjectNode();
        for (String part : List.of("points", "sessions", "muscles", "exercises", "records")) all.withObject("/evolution").set(part, evolution.path(part));
        JsonNode summary = api.ok(get(SUMMARY), null, as);
        all.set("days", summary.path("days"));
        all.set("recovery", summary.path("recovery"));
        var history = all.putArray("history");
        for (JsonNode session : api.ok(get(SESSIONS), null, as).path("content")) {
            history.add(session);
            JsonNode full = api.session(as, session);
            history.add(full.path("totals"));
            full.path("exercises").forEach(e -> history.add(e.path("sets")).add(e.path("last")).add(e.path("bestBefore")));
        }
        return json.readTree(all.toString().replaceAll("\"(id|sessionId|version)\":\\d+", "\"$1\":0"));
    }

    private long queries(Account as, String path) throws Exception {
        Statistics statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        api.ok(get(path), null, as);
        return statistics.getPrepareStatementCount();
    }

    private static String suggestion(JsonNode session) {
        JsonNode suggestion = session.at("/exercises/0/suggestion");
        return suggestion.path("outcome").asString() + " " + suggestion.path("sets").valueStream()
            .map(set -> set.path("weightKg").decimalValue().stripTrailingZeros().toPlainString() + "x" + set.path("reps")).collect(Collectors.joining(" "))
            + " " + suggestion.at("/reason/code").asString();
    }

    private static String path(JsonNode routine) { return ROUTINES + "/" + routine.path("id"); }

    private static String key() { return UUID.randomUUID().toString(); }
}
