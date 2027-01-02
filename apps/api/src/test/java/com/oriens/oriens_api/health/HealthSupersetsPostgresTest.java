package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.stream.Collectors;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #332: neighbours of a routine and of a session done in turns, over the HTTP API. */
@DietTest
class HealthSupersetsPostgresTest {
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;
    private final List<String> exercises = new ArrayList<>();

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        api.ok(get(EXERCISES).param("size", "6"), null, owner).path("content").forEach(e -> exercises.add("CATALOG " + e.path("id")));
    }

    @Test
    void aRoutineOnlyTakesNeighboursAndASessionStartsWithThem() throws Exception {
        for (String wrong : List.of("1 - -", "1 - 1", "1 1 2", "1 1 - 1 1"))
            assertThat(api.refusal(post(ROUTINES).header("Idempotency-Key", key()), body(wrong), owner)).as(wrong).isEqualTo("400 INVALID_REQUEST workouts");
        JsonNode routine = routine("7 7 - 3 3");
        assertThat(supersets(routine.at("/workouts/0"))).as("numbered by their order").isEqualTo("1 1 - 2 2");
        JsonNode session = api.startOf(owner, routine);
        assertThat(supersets(session)).isEqualTo("1 1 - 2 2");
        api.did(owner, session, 1, 0, "50", 8);
        api.did(owner, session, 0, 0, "50", 8);
        JsonNode back = api.ok(get(SESSIONS + "/current"), null, owner).path("session");
        assertThat(supersets(back)).as("the open session comes back with them").isEqualTo("1 1 - 2 2");
        assertThat(order(back)).isEqualTo(order(session));
        JsonNode saved = api.finish(owner, session).path("session");
        assertThat(supersets(saved)).as("only the two that were done stay").isEqualTo("1 1");
        assertThat(saved.at("/totals/effectiveSets").asInt()).isEqualTo(2);
    }

    /** 70 × 8 and 25 × 15 in turns: 935 kg, and each set is of its own exercise. */
    @Test
    void eachSetCountsForItsOwnExercise() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1"));
        assertThat(api.did(owner, session, 0, 0, "70", 8).at("/record/type").asString()).isEqualTo("FIRST");
        assertThat(api.did(owner, session, 1, 0, "25", 15).at("/record/type").asString()).isEqualTo("FIRST");
        JsonNode totals = api.session(owner, session).path("totals");
        assertThat(totals.path("volumeKg").asInt() + " " + totals.path("effectiveSets").asInt()).isEqualTo("935 2");
    }

    @Test
    void theSessionChangesItsOrderAndItsSupersetsAndNotTheRoutine() throws Exception {
        JsonNode routine = routine("1 1 - -"), session = api.startOf(owner, routine);
        api.did(owner, session, 0, 0, "50", 8);
        JsonNode set = api.session(owner, session).at("/exercises/0/sets/0");
        List<Long> ids = order(session);
        String joined = places(ids.get(2), 5, ids.get(0), 5, ids.get(1), 5, ids.get(3), null);
        JsonNode changed = api.ok(arrange(session), joined, owner);
        assertThat(order(changed)).containsExactly(ids.get(2), ids.get(0), ids.get(1), ids.get(3));
        assertThat(supersets(changed)).isEqualTo("1 1 1 -");
        assertThat(changed.at("/exercises/1/sets/0")).as("the set done goes with its exercise").isEqualTo(set);
        assertThat(changed.path("version").asLong()).isGreaterThan(session.path("version").asLong());

        assertThat(api.ok(arrange(session), joined, owner)).as("sent again, over the old version").isEqualTo(changed);
        assertThat(api.refusal(arrange(session), places(ids.get(0), null, ids.get(1), null, ids.get(2), null, ids.get(3), null), owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(at(session) + "/exercises"), joined, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        JsonNode alone = api.ok(arrange(changed), places(ids.get(0), null, ids.get(1), null, ids.get(2), null, ids.get(3), null), owner);
        assertThat(supersets(alone)).isEqualTo("- - - -");
        assertThat(supersets(api.ok(get(ROUTINES), null, owner).get(0).at("/workouts/0"))).isEqualTo("1 1 - -");
    }

    @Test
    void anIncompleteOrInvalidArrangementIsRefused() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1 -"));
        Account other = api.account();
        JsonNode theirs = api.free(other, exercises.get(0), exercises.get(1));
        List<Long> ids = order(session);
        assertThat(api.refusal(arrange(session), places(ids.get(0), 1, ids.get(1), null, ids.get(2), 1), owner)).isEqualTo("400 INVALID_REQUEST exercises");
        assertThat(api.refusal(arrange(session), places(ids.get(0), 1, ids.get(1), null, ids.get(2), null), owner)).isEqualTo("400 INVALID_REQUEST exercises");
        assertThat(api.refusal(arrange(session), places(ids.get(0), null, ids.get(1), null), owner)).isEqualTo("400 INVALID_REQUEST exercises");
        assertThat(api.refusal(arrange(session), places(ids.get(0), null, ids.get(0), null, ids.get(1), null), owner)).isEqualTo("400 INVALID_REQUEST exercises");
        assertThat(api.refusal(arrange(session), "{\"exercises\":[]}", owner)).isEqualTo("400 INVALID_REQUEST exercises");
        assertThat(api.refusal(arrange(session), places(ids.get(0), 51, ids.get(1), null, ids.get(2), null), owner)).isEqualTo("400 INVALID_REQUEST exercises[0].superset");

        assertThat(api.refusal(arrange(session), places(ids.get(0), 1, ids.get(1), 1, ids.get(2), null), other)).as("their session").isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(arrange(session), places(ids.get(0), null, ids.get(1), null, order(theirs).get(0), null), owner)).as("their exercise").isEqualTo("404 NOT_FOUND");
        assertThat(api.session(owner, session)).isEqualTo(session);
        assertThat(api.session(other, theirs)).isEqualTo(theirs);

        api.did(owner, session, 0, 0, "50", 8);
        api.did(owner, session, 1, 0, "50", 8);
        JsonNode saved = api.finish(owner, session).path("session");
        assertThat(api.refusal(arrange(saved), places(ids.get(1), null, ids.get(0), null), owner)).isEqualTo("422 SESSION_FINISHED");
    }

    @Test
    void swappingStaysInTheSupersetAndRemovingEndsTheOneThatIsLeftWithOne() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1 2 2"));
        JsonNode replaced = api.now(owner, session, exercise(session, 1), "{\"exercise\":" + choice(exercises.get(4)) + "}");
        assertThat(supersets(replaced)).isEqualTo("1 1 2 2");
        api.did(owner, replaced, 0, 0, "50", 8);
        JsonNode split = api.now(owner, session, exercise(replaced, 0), "{\"exercise\":" + choice(exercises.get(5)) + "}");
        assertThat(supersets(split)).as("the sets done, the new one and the partner").isEqualTo("1 1 1 2 2");
        assertThat(split.at("/exercises/0/sets").size() + " " + split.at("/exercises/1/sets").size()).isEqualTo("1 1");

        assertThat(supersets(api.create(at(session) + "/exercises", choices(exercises.get(1)), owner))).as("one added is outside").isEqualTo("1 1 1 2 2 -");
        assertThat(supersets(api.now(owner, session, remove(split, 1), null))).isEqualTo("1 1 2 2 -");
        assertThat(supersets(api.now(owner, session, remove(split, 0), null))).as("one alone is not a superset").isEqualTo("- 1 1 -");
        assertThat(db.queryForList("select superset from health_session_exercise where user_id=? order by position", Integer.class, owner.id())).containsExactly(null, 1, 1, null);
    }

    @Test
    void theSupersetsFollowWhatLeavesTheHistoryAndTheLibrary() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1"));
        api.did(owner, session, 0, 0, "50", 8);
        JsonNode last = api.did(owner, session, 1, 0, "50", 8);
        JsonNode saved = api.finish(owner, session).path("session");
        api.send(delete(at(saved) + "/sets/" + last.path("id")).header("If-Match", match(last.path("version").asLong())), null, owner);
        assertThat(supersets(api.session(owner, saved))).isEqualTo("-");

        long custom = api.exercise(owner, "Remada", "BACK", "MACHINE").path("id").asLong();
        JsonNode routine = api.create(ROUTINES, routineOf(planned(exercises.get(0), 1, 8, 8, "'superset':1"), planned("CUSTOM " + custom, 1, 8, 8, "'superset':1")), owner);
        api.send(delete(CUSTOM + "/" + custom).header("If-Match", match(0)), null, owner);
        assertThat(supersets(api.ok(get(ROUTINES + "/" + routine.path("id")), null, owner).at("/workouts/0"))).isEqualTo("-");
        assertThat(supersets(api.startOf(owner, routine))).isEqualTo("-");
    }

    /** The previous version removes and adds exercises without knowing their supersets. */
    @Test
    void whatThePreviousVersionLeavesIsNeverReadAsASuperset() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1 -"));
        db.update("delete from health_session_exercise where id=?", order(session).get(1));
        JsonNode read = api.session(owner, session);
        assertThat(supersets(read)).isEqualTo("- -");
        api.did(owner, session, 0, 0, "50", 8);
        db.update("insert into health_workout_set(user_id,session_exercise_id,position,type,reps) values(?,?,9,'WORKING',8)", owner.id(), order(session).get(0));
        assertThat(supersets(api.now(owner, session, exercise(read, 0), "{\"exercise\":" + choice(exercises.get(4)) + "}"))).isEqualTo("- - -");
    }

    /** Sets being saved while the exercises change places, join and leave: every set is kept and the supersets stay valid. */
    @Test
    void changingTheSupersetsWhileSetsAreSavedLosesNothing() throws Exception {
        JsonNode session = api.startOf(owner, routine("1 1 - -"));
        List<Long> ids = order(session);
        List<Callable<MockHttpServletResponse>> calls = new ArrayList<>();
        for (int e = 0; e < 3; e++) for (int s = 0; s < 2; s++) {
            JsonNode set = session.path("exercises").get(e).path("sets").get(s);
            calls.add(() -> api.send(write(session, set), done("WORKING", "50", 8), owner));
        }
        calls.add(() -> api.send(arrange(session), places(ids.get(1), 1, ids.get(2), 1, ids.get(0), 1, ids.get(3), null), owner));
        calls.add(() -> api.send(arrange(session), places(ids.get(3), 1, ids.get(2), 1, ids.get(0), 2, ids.get(1), 2), owner));
        calls.add(() -> api.send(remove(session, 3).header("If-Match", match(session.path("version").asLong())), null, owner));
        List<Integer> answers = together(calls);
        assertThat(answers.subList(0, 6)).as("no set conflicts with the exercises").containsOnly(200);
        assertThat(answers.subList(6, 9)).as("one change wins and the others see another version").containsOnlyOnce(200);
        JsonNode after = api.session(owner, session);
        assertThat(after.at("/totals/doneSets").asInt()).isEqualTo(6);
        assertThat(supersets(after)).isIn("1 1 1 -", "1 1 2 2", "1 1 -");
    }

    private static List<Integer> together(List<Callable<MockHttpServletResponse>> calls) throws Exception {
        CyclicBarrier start = new CyclicBarrier(calls.size());
        List<Integer> statuses = new ArrayList<>();
        try (var threads = Executors.newFixedThreadPool(calls.size())) {
            List<Future<MockHttpServletResponse>> answers = new ArrayList<>();
            for (var call : calls) answers.add(threads.submit(() -> {
                start.await(10, TimeUnit.SECONDS);
                return call.call();
            }));
            for (var answer : answers) statuses.add(answer.get(20, TimeUnit.SECONDS).getStatus());
        }
        return statuses;
    }

    private JsonNode routine(String supersets) throws Exception { return api.create(ROUTINES, body(supersets), owner); }

    /** Two sets in each exercise, and its superset or "-". */
    private String body(String supersets) {
        String[] numbers = supersets.split(" ");
        String[] planned = new String[numbers.length];
        for (int i = 0; i < numbers.length; i++) planned[i] = planned(exercises.get(i), 2, 8, 10, numbers[i].equals("-") ? "" : "'superset':" + numbers[i]);
        return routineOf(planned);
    }

    private static String supersets(JsonNode workout) {
        return workout.path("exercises").valueStream().map(e -> e.path("superset").isNull() ? "-" : e.path("superset").toString()).collect(Collectors.joining(" "));
    }

    private static List<Long> order(JsonNode session) { return session.path("exercises").valueStream().map(e -> e.path("id").asLong()).toList(); }

    /** Pairs of an exercise of the session and its superset. */
    private static String places(Object... pairs) {
        List<String> places = new ArrayList<>();
        for (int i = 0; i < pairs.length; i += 2) places.add("{\"id\":" + pairs[i] + ",\"superset\":" + pairs[i + 1] + "}");
        return "{\"exercises\":[" + String.join(",", places) + "]}";
    }

    private static MockHttpServletRequestBuilder arrange(JsonNode session) {
        return put(at(session) + "/exercises").header("If-Match", match(session.path("version").asLong()));
    }

    private static MockHttpServletRequestBuilder exercise(JsonNode session, int index) { return put(at(session) + "/exercises/" + order(session).get(index)); }

    private static MockHttpServletRequestBuilder remove(JsonNode session, int index) { return delete(at(session) + "/exercises/" + order(session).get(index)); }

    private static String key() { return UUID.randomUUID().toString(); }
}
