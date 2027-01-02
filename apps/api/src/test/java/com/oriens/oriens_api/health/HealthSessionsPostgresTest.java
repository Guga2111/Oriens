package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #324: the live workout, from the start to the end, over the HTTP API. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-sessions-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-sessions-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@PostgresTest
class HealthSessionsPostgresTest {
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;
    private String bench, squat, curl;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        bench = "CATALOG " + api.catalog("supino reto com barra");
        squat = "CATALOG " + api.catalog("agachamento livre com barra");
        curl = "CATALOG " + api.catalog("rosca");
    }

    /** The plan of the routine, and the weights of the last time set by set. */
    @Test
    void aSessionStartsFromTheRoutineWithTheWeightsOfTheLastTime() throws Exception {
        JsonNode workout = routine(bench, 3).at("/workouts/0");
        JsonNode first = api.start(owner, from(workout));
        assertThat(first.path("name").asString()).isEqualTo("Push");
        assertThat(first.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(first.path("workoutId")).isEqualTo(workout.path("id"));
        assertThat(first.at("/exercises/0/repsMin").asInt()).isEqualTo(8);
        assertThat(first.at("/exercises/0/last").isNull()).isTrue();
        assertThat(sets(first, 0)).containsExactly("WORKING null 8 false", "WORKING null 8 false", "WORKING null 8 false");

        api.did(owner, first, 0, 0, "80", 8);
        api.did(owner, first, 0, 1, "77.5", 9);
        api.finish(owner, first);
        JsonNode second = api.start(owner, from(workout));
        assertThat(sets(second, 0)).as("the third repeats the last one").containsExactly("WORKING 80.0 8 false", "WORKING 77.5 9 false", "WORKING 77.5 9 false");
        assertThat(second.at("/exercises/0/last/sets")).hasSize(2);
        assertThat(second.at("/exercises/0/last/sessionId")).isEqualTo(first.path("id"));
        assertThat(second.at("/exercises/0/bestBefore/weightKg").asDouble()).isEqualTo(80);
    }

    @Test
    void theOpenSessionComesBackWithEverySavedSet() throws Exception {
        assertThat(current().isNull()).isTrue();
        JsonNode started = api.free(owner, bench, squat);
        api.did(owner, started, 0, 0, "80", 8);
        api.ok(write(started, started.at("/exercises/1/sets/2")), "{\"type\":\"FAILURE\",\"weightKg\":120.25,\"reps\":5,\"rir\":1,\"done\":true}", owner);
        today.set("2026-12-27T09:00:00Z");
        JsonNode back = current();
        assertThat(back.path("id")).isEqualTo(started.path("id"));
        assertThat(sets(back, 0)).containsExactly("WORKING 80.0 8 true", "WORKING null 10 false", "WORKING null 10 false");
        assertThat(sets(back, 1)).containsExactly("WORKING null 10 false", "WORKING null 10 false", "FAILURE 120.25 5 true");
        assertThat(back.at("/exercises/1/sets/2/rir").asInt()).isEqualTo(1);
        assertThat(back.at("/totals/doneSets").asInt() + "/" + back.at("/totals/totalSets").asInt()).isEqualTo("2/6");
        assertThat(back.at("/totals/volumeKg").asDouble()).isEqualTo(80 * 8 + 120.25 * 5);
    }

    @Test
    void aFreeWorkoutStartsEmptyTakesExercisesInOrderAndChangesNoRoutine() throws Exception {
        JsonNode routine = routine(bench, 3);
        JsonNode free = api.start(owner, "{}");
        assertThat(free.path("name").asString()).isEqualTo("Treino livre");
        assertThat(free.path("exercises")).isEmpty();
        assertThat(free.path("workoutId").isNull() && free.path("routineId").isNull()).isTrue();
        api.create(at(free) + "/exercises", choices(squat, bench), owner);
        JsonNode chosen = api.create(at(free) + "/exercises", choices(curl), owner);
        assertThat(exercises(chosen)).containsExactly(squat, bench, curl);
        assertThat(api.refusal(post(at(free) + "/exercises").header("Idempotency-Key", key()), choices(bench), owner)).isEqualTo("422 EXERCISE_REPEATED exercise");
        assertThat(exercises(current())).containsExactly(squat, bench, curl);
        api.did(owner, chosen, 0, 0, "100", 5);
        api.finish(owner, free);
        assertThat(api.ok(get(ROUTINES + "/" + routine.path("id").asLong()), null, owner).path("version")).isEqualTo(routine.path("version"));
        assertThat(api.ok(get(ROUTINES), null, owner).get(0).at("/workouts/0/exercises")).hasSize(1);
    }

    @Test
    void finishingKeepsOnlyWhatWasDone() throws Exception {
        JsonNode started = api.free(owner, bench, squat);
        api.did(owner, started, 0, 1, "80", 8);
        today.set("2026-12-25T16:00:00Z");
        JsonNode end = api.finish(owner, started);
        assertThat(end.path("outcome").asString()).isEqualTo("SAVED");
        JsonNode saved = end.path("session");
        assertThat(saved.path("status").asString()).isEqualTo("FINISHED");
        assertThat(saved.path("finishedAt").asString()).isEqualTo("2026-12-25T16:00:00Z");
        assertThat(exercises(saved)).containsExactly(bench);
        assertThat(sets(saved, 0)).containsExactly("WORKING 80.0 8 true");
        assertThat(current().isNull()).isTrue();
        assertThat(history()).hasSize(1);
        assertThat(api.ok(post(at(started) + "/finish").header("If-Match", match(0)), null, owner)).as("the answer was lost and it is sent again").isEqualTo(end);
    }

    @Test
    void finishingWithoutAnySetDoneLeavesNothingInTheHistory() throws Exception {
        JsonNode started = api.free(owner, bench);
        JsonNode end = api.finish(owner, started);
        assertThat(end.path("outcome").asString()).isEqualTo("DISCARDED");
        assertThat(end.path("session").isNull()).isTrue();
        assertThat(history()).isEmpty();
        assertThat(current().isNull()).isTrue();
        assertThat(api.refusal(get(at(started)), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(rows("health_workout_set") + rows("health_session_exercise") + rows("health_workout_session")).isZero();
    }

    /** The session forgotten since yesterday ends when its last set was done, not when the next one starts. */
    @Test
    void switchingWorkoutsAsksFirstThenKeepsTheSetsDone() throws Exception {
        JsonNode workout = routine(bench, 1).at("/workouts/0");
        JsonNode forgotten = api.free(owner, squat);
        api.did(owner, forgotten, 0, 0, "100", 5);
        today.setDay("2026-12-26");
        assertThat(api.refusal(start(), from(workout), owner)).isEqualTo("409 SESSION_IN_PROGRESS");
        assertThat(current().path("id")).isEqualTo(forgotten.path("id"));

        JsonNode next = api.start(owner, "{\"workoutId\":" + workout.path("id") + ",\"replacesSessionId\":" + forgotten.path("id") + "}");
        assertThat(current().path("id")).isEqualTo(next.path("id"));
        assertThat(api.session(owner, forgotten).path("finishedAt").asString()).isEqualTo("2026-12-25T15:00:00Z");
        assertThat(history()).hasSize(1);

        JsonNode last = api.start(owner, "{\"replacesSessionId\":" + next.path("id") + "}");
        assertThat(api.refusal(get(at(next)), null, owner)).as("nothing was done in it").isEqualTo("404 NOT_FOUND");
        assertThat(history()).hasSize(1);
        assertThat(api.refusal(start(), "{\"replacesSessionId\":" + forgotten.path("id") + "}", owner)).as("not the one under way").isEqualTo("409 SESSION_IN_PROGRESS");
        assertThat(api.refusal(start(), "{\"workoutId\":999999999,\"replacesSessionId\":" + last.path("id") + "}", owner)).isEqualTo("404 NOT_FOUND");
        assertThat(current().path("id")).as("a refused start ends nothing").isEqualTo(last.path("id"));
    }

    @Test
    void simultaneousStartsLeaveASingleSessionUnderWay() throws Exception {
        List<MockHttpServletResponse> answers = together(6, i -> api.post(SESSIONS, key(), "{}", owner));
        assertThat(answers).extracting(MockHttpServletResponse::getStatus).containsOnly(201, 409).containsOnlyOnce(201);
        for (MockHttpServletResponse answer : answers)
            if (answer.getStatus() == 409) assertThat(api.read(answer).path("code").asString()).isEqualTo("SESSION_IN_PROGRESS");
        assertThat(rows("health_workout_session")).isEqualTo(1);
        assertThatThrownBy(() -> db.update("insert into health_workout_session(user_id,name,status,started_at) values(?,'X','IN_PROGRESS',now())", owner.id()))
            .as("the database is the guarantee").isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_health_workout_session_in_progress");
    }

    @Test
    void repeatingARequestWithTheSameKeyDoesItOnce() throws Exception {
        String start = key(), exercise = key(), set = key();
        JsonNode session = api.read(api.post(SESSIONS, start, "{}", owner));
        assertThat(api.read(api.post(SESSIONS, start, "{}", owner))).isEqualTo(session);
        JsonNode chosen = api.read(api.post(at(session) + "/exercises", exercise, choices(bench), owner));
        assertThat(api.read(api.post(at(session) + "/exercises", exercise, choices(bench), owner))).isEqualTo(chosen);
        String sets = at(session) + "/exercises/" + chosen.at("/exercises/0/id") + "/sets";
        List<MockHttpServletResponse> answers = together(4, i -> api.post(sets, set, done("WORKING", "80", 8), owner));
        assertThat(answers).extracting(MockHttpServletResponse::getStatus).containsOnly(201);
        assertThat(sets(current(), 0)).hasSize(4).endsWith("WORKING 80.0 8 true");
        for (String path : List.of(SESSIONS, at(session) + "/exercises", sets))
            assertThat(api.refusal(post(path), path.equals(SESSIONS) ? "{}" : path.equals(sets) ? done("WORKING", "80", 8) : choices(squat), owner))
                .isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
    }

    /** Repeated taps and a network that fails: every copy of the request answers the same set, with the same record. */
    @Test
    void sendingTheSameSetAgainNeitherDuplicatesNorConflicts() throws Exception {
        JsonNode session = api.free(owner, bench);
        JsonNode set = session.at("/exercises/0/sets/0");
        List<MockHttpServletResponse> answers = together(5, i -> api.send(write(session, set), done("WORKING", "80", 8), owner));
        assertThat(answers).extracting(MockHttpServletResponse::getStatus).containsOnly(200);
        List<JsonNode> bodies = new ArrayList<>();
        for (MockHttpServletResponse answer : answers) bodies.add(api.read(answer));
        assertThat(bodies).extracting(b -> b.path("id") + " v" + b.path("version") + " " + b.at("/record/type").asString())
            .containsOnly(set.path("id") + " v" + (set.path("version").asLong() + 1) + " FIRST");
        assertThat(sets(current(), 0)).hasSize(3);
        assertThat(rows("health_workout_set where completed_at is not null and")).isEqualTo(1);

        assertThat(api.refusal(write(session, set), done("WORKING", "82.5", 8), owner)).as("another content over an old version").isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(at(session) + "/sets/" + set.path("id")), done("WORKING", "80", 8), owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        JsonNode undone = api.ok(write(session, bodies.getFirst()), "{\"type\":\"WORKING\",\"weightKg\":80,\"reps\":8,\"done\":false}", owner);
        assertThat(undone.path("done").asBoolean() || !undone.path("record").isNull()).isFalse();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{'weightKg':80,'reps':8,'done':true}                              | 400 INVALID_REQUEST type",
        "{'type':'DROP','weightKg':80,'reps':8,'done':true}                | 400 INVALID_REQUEST",
        "{'type':'WORKING','weightKg':80,'reps':8}                         | 400 INVALID_REQUEST done",
        "{'type':'WORKING','reps':8,'done':true}                           | 400 INVALID_REQUEST weightKg",
        "{'type':'WORKING','weightKg':80,'done':true}                      | 400 INVALID_REQUEST reps",
        "{'type':'WORKING','weightKg':-1,'reps':8,'done':true}             | 400 INVALID_REQUEST weightKg",
        "{'type':'WORKING','weightKg':999.5,'reps':8,'done':true}          | 400 INVALID_REQUEST weightKg",
        "{'type':'WORKING','weightKg':80.125,'reps':8,'done':true}         | 400 INVALID_REQUEST weightKg",
        "{'type':'WORKING','weightKg':80,'reps':0,'done':true}             | 400 INVALID_REQUEST reps",
        "{'type':'WORKING','weightKg':80,'reps':101,'done':true}           | 400 INVALID_REQUEST reps",
        "{'type':'WORKING','weightKg':80,'reps':8,'rir':6,'done':true}     | 400 INVALID_REQUEST rir",
        "{'type':'WORKING','weightKg':80,'reps':8,'done':true,'record':1}  | 400 INVALID_REQUEST"
    })
    void anInvalidSetIsRefused(String body, String refusal) throws Exception {
        JsonNode session = api.free(owner, bench);
        String sent = body.replace('\'', '"');
        assertThat(api.refusal(write(session, session.at("/exercises/0/sets/0")), sent, owner)).isEqualTo(refusal.strip());
        assertThat(api.refusal(post(at(session) + "/exercises/" + session.at("/exercises/0/id") + "/sets").header("Idempotency-Key", key()), sent, owner)).isEqualTo(refusal.strip());
        assertThat(current()).isEqualTo(session);
    }

    @Test
    void swappingBeforeAnySetTakesThePlaceAndAfterKeepsWhatWasDone() throws Exception {
        JsonNode session = api.free(owner, bench, squat);
        JsonNode replaced = api.ok(swap(session, 0), "{\"exercise\":" + choice(curl) + "}", owner);
        assertThat(exercises(replaced)).containsExactly(curl, squat);
        assertThat(replaced.at("/exercises/0/sets")).hasSize(3);
        assertThat(replaced.path("version").asLong()).isGreaterThan(session.path("version").asLong());

        api.did(owner, replaced, 0, 0, "20", 10);
        JsonNode split = api.ok(swap(replaced, 0), "{\"exercise\":" + choice(bench) + "}", owner);
        assertThat(exercises(split)).as("right after the one it replaces").containsExactly(curl, bench, squat);
        assertThat(sets(split, 0)).containsExactly("WORKING 20.0 10 true");
        assertThat(split.at("/exercises/1/sets")).as("what was still to do").hasSize(2);

        assertThat(api.refusal(swap(split, 1), "{\"exercise\":" + choice(squat) + "}", owner)).isEqualTo("422 EXERCISE_REPEATED exercise");
        assertThat(api.refusal(swap(session, 2, split), "{\"exercise\":{\"source\":\"CATALOG\",\"id\":999999999}}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(swap(split, 2), "{\"exercise\":{\"source\":\"CATALOG\",\"id\":999999999}}", owner)).isEqualTo("404 NOT_FOUND");
        assertThat(current()).isEqualTo(split);
        JsonNode without = api.ok(delete(at(split) + "/exercises/" + split.at("/exercises/1/id")).header("If-Match", match(split.path("version").asLong())), null, owner);
        assertThat(exercises(without)).containsExactly(curl, squat);
    }

    @Test
    void aFinishedSessionCanBeCorrectedButNeverLeftEmpty() throws Exception {
        JsonNode started = api.free(owner, bench, squat);
        api.did(owner, started, 0, 0, "80", 8);
        api.did(owner, started, 1, 0, "100", 5);
        JsonNode saved = api.finish(owner, started).path("session");
        today.setDay("2026-12-28");
        JsonNode set = saved.at("/exercises/0/sets/0");
        JsonNode corrected = api.ok(write(saved, set), done("WORKING", "82.5", 8), owner);
        JsonNode added = api.create(at(saved) + "/exercises/" + saved.at("/exercises/0/id") + "/sets", done("WORKING", "80", 6), owner);
        assertThat(db.queryForList("select distinct completed_at::date::text from health_workout_set where user_id=?", String.class, owner.id())).containsExactly("2026-12-25");
        assertThat(api.refusal(write(saved, corrected), "{\"type\":\"WORKING\",\"weightKg\":80,\"reps\":8,\"done\":false}", owner)).isEqualTo("422 SESSION_FINISHED done");
        assertThat(api.refusal(post(at(saved) + "/exercises").header("Idempotency-Key", key()), choices(curl), owner)).isEqualTo("422 SESSION_FINISHED");
        assertThat(api.refusal(swap(saved, 0), "{\"exercise\":" + choice(curl) + "}", owner)).isEqualTo("422 SESSION_FINISHED");

        for (JsonNode gone : List.of(corrected, added)) assertThat(api.send(removal(saved, gone), null, owner).getStatus()).isEqualTo(204);
        JsonNode left = api.session(owner, saved);
        assertThat(exercises(left)).as("it left with its last set").containsExactly(squat);
        assertThat(left.path("version").asLong()).isGreaterThan(saved.path("version").asLong());
        assertThat(api.refusal(removal(left, left.at("/exercises/0/sets/0")), null, owner)).isEqualTo("422 SESSION_NEEDS_A_SET");
        assertThat(api.refusal(delete(at(left) + "/exercises/" + left.at("/exercises/0/id")).header("If-Match", match(left.path("version").asLong())), null, owner)).isEqualTo("422 SESSION_NEEDS_A_SET");
        assertThat(api.refusal(delete(at(left)).header("If-Match", match(saved.path("version").asLong())), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.send(delete(at(left)).header("If-Match", match(left.path("version").asLong())), null, owner).getStatus()).isEqualTo(204);
        assertThat(history()).isEmpty();
    }

    @Test
    void aSessionOfAnotherAccountIsNotFoundAndNothingOfItCanBeLinked() throws Exception {
        Account other = api.account();
        long theirWorkout = routine(bench, 1).at("/workouts/0/id").asLong();
        String theirExercise = "CUSTOM " + api.exercise(owner, "Remada", "BACK", "MACHINE").path("id").asLong();
        JsonNode theirs = api.free(owner, bench, squat);
        JsonNode mine = api.free(other, bench);
        String exercise = at(theirs) + "/exercises/" + theirs.at("/exercises/0/id"), set = done("WORKING", "80", 8), swap = "{\"exercise\":" + choice(curl) + "}";

        assertThat(api.refusal(get(at(theirs)), null, other)).isEqualTo("404 NOT_FOUND");
        for (var attempt : List.of(delete(at(theirs)), post(at(theirs) + "/finish"), delete(exercise), delete(at(theirs) + "/sets/" + theirs.at("/exercises/0/sets/0/id"))))
            assertThat(api.refusal(attempt.header("If-Match", match(theirs.path("version").asLong())), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(swap(theirs, 0), swap, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(write(theirs, theirs.at("/exercises/0/sets/0")), set, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(at(theirs) + "/exercises").header("Idempotency-Key", key()), choices(curl), other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(exercise + "/sets").header("Idempotency-Key", key()), set, other)).isEqualTo("404 NOT_FOUND");

        assertThat(api.refusal(start(), "{\"replacesSessionId\":" + theirs.path("id") + "}", other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(start(), "{\"workoutId\":" + theirWorkout + "}", other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(at(mine) + "/exercises").header("Idempotency-Key", key()), choices(theirExercise), other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(swap(mine, 0), "{\"exercise\":" + choice(theirExercise) + "}", other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(swap(mine, theirs.at("/exercises/0/id").asLong()), swap, other)).as("their exercise in my session").isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(write(mine, theirs.at("/exercises/0/sets/0")), set, other)).as("their set in my session").isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(post(at(mine) + "/exercises/" + theirs.at("/exercises/0/id") + "/sets").header("Idempotency-Key", key()), set, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.session(owner, theirs)).isEqualTo(theirs);
        assertThat(api.session(other, mine)).isEqualTo(mine);
    }

    private interface Call { MockHttpServletResponse at(int i) throws Exception; }

    private static List<MockHttpServletResponse> together(int calls, Call call) throws Exception {
        CyclicBarrier start = new CyclicBarrier(calls);
        List<Future<MockHttpServletResponse>> answers = new ArrayList<>();
        List<MockHttpServletResponse> responses = new ArrayList<>();
        try (var threads = Executors.newFixedThreadPool(calls)) {
            for (int i = 0; i < calls; i++) {
                int index = i;
                answers.add(threads.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return call.at(index);
                }));
            }
            for (Future<MockHttpServletResponse> answer : answers) responses.add(answer.get(20, TimeUnit.SECONDS));
        }
        return responses;
    }

    private JsonNode routine(String exercise, int sets) throws Exception {
        return api.create(ROUTINES, "{\"name\":\"PPL\",\"mode\":\"SEQUENTIAL\",\"workouts\":[{\"name\":\"Push\",\"exercises\":[{\"exercise\":" + choice(exercise)
            + ",\"sets\":" + sets + ",\"repsMin\":8,\"repsMax\":10}]}]}", owner);
    }

    private JsonNode current() throws Exception { return api.ok(get(SESSIONS + "/current"), null, owner).path("session"); }

    private JsonNode history() throws Exception { return api.ok(get(SESSIONS), null, owner).path("content"); }

    private long rows(String table) {
        return db.queryForObject("select count(*) from " + table + (table.endsWith("and") ? "" : " where") + " user_id=?", Long.class, owner.id());
    }

    private static List<String> exercises(JsonNode session) {
        List<String> all = new ArrayList<>();
        session.path("exercises").forEach(e -> all.add(e.at("/exercise/source").asString() + " " + e.at("/exercise/id").asLong()));
        return all;
    }

    private static List<String> sets(JsonNode session, int exercise) {
        List<String> all = new ArrayList<>();
        session.path("exercises").get(exercise).path("sets").forEach(s -> all.add(s.path("type").asString() + " "
            + (s.path("weightKg").isNull() ? null : s.path("weightKg").asDouble()) + " " + s.path("reps").asInt() + " " + s.path("done").asBoolean()));
        return all;
    }

    private static MockHttpServletRequestBuilder swap(JsonNode session, int exercise) {
        return swap(session, session.path("exercises").get(exercise).path("id").asLong());
    }

    /** The exercise of now with the version of before. */
    private static MockHttpServletRequestBuilder swap(JsonNode before, int exercise, JsonNode now) {
        return swap(before, now.path("exercises").get(exercise).path("id").asLong());
    }

    private static MockHttpServletRequestBuilder swap(JsonNode session, long exercise) {
        return put(at(session) + "/exercises/" + exercise).header("If-Match", match(session.path("version").asLong()));
    }

    private static MockHttpServletRequestBuilder removal(JsonNode session, JsonNode set) {
        return delete(at(session) + "/sets/" + set.path("id")).header("If-Match", match(set.path("version").asLong()));
    }

    private static MockHttpServletRequestBuilder start() { return post(SESSIONS).header("Idempotency-Key", key()); }

    private static String from(JsonNode workout) { return "{\"workoutId\":" + workout.path("id") + "}"; }

    private static String key() { return UUID.randomUUID().toString(); }
}
