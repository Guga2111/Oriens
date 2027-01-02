package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.util.Arrays;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #332: a set with reductions, in everything that adds up or lists the sets, over the HTTP API. */
@DietTest
class HealthDropSetsPostgresTest {
    private static final String SUMMARY = "/api/v1/health/summary", EVOLUTION = "/api/v1/health/evolution";
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;
    private String bench, squat;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        bench = "CATALOG " + api.catalog("supino reto com barra");
        squat = "CATALOG " + api.catalog("agachamento livre com barra");
    }

    /** 60 × 10, 45 × 8 and 35 × 6: 1,170 kg in one effective set. */
    @Test
    void itIsOneSetWithTheVolumeOfEveryStage() throws Exception {
        JsonNode session = api.free(owner, bench);
        JsonNode set = api.ok(write(session, session.at("/exercises/0/sets/0")), drop("60", 10, "45x8", "35x6"), owner);
        assertThat(stages(set)).isEqualTo("60x10 45x8 35x6");
        String totals = "{\"doneSets\":1,\"totalSets\":3,\"effectiveSets\":1,\"volumeKg\":1170";
        assertThat(api.session(owner, session).path("totals").toString()).startsWith(totals);
        assertThat(api.ok(get(SUMMARY), null, owner).at("/days/6/workouts/0/totals").toString()).startsWith(totals);
        assertThat(api.ok(get(SUMMARY), null, owner).at("/recovery/muscles/0/session/equivalentSets").asDouble()).as("the chest").isEqualTo(1);

        JsonNode saved = api.finish(owner, session).path("session");
        assertThat(stages(saved.at("/exercises/0/sets/0"))).isEqualTo("60x10 45x8 35x6");
        assertThat(api.ok(get(SESSIONS), null, owner).at("/content/0/totals/volumeKg").asDouble()).isEqualTo(1170);
        JsonNode evolution = api.ok(get(EVOLUTION).param("startDate", "2026-12-25"), null, owner);
        assertThat(evolution.at("/points/0/volumeKg").asDouble()).isEqualTo(1170);
        assertThat(evolution.at("/sessions/0/effectiveSets").asInt() + " " + evolution.at("/sessions/0/volumeKg").asDouble()).isEqualTo("1 1170.0");
        assertThat(evolution.at("/muscles/0/primarySets").asInt() + " " + evolution.at("/muscles/0/equivalentSets").asDouble()).isEqualTo("1 1.0");
        JsonNode point = evolution.at("/exercises/0/sessions/0");
        assertThat(point.path("weightKg").asDouble() + " " + point.path("estimatedOneRepMaxKg").asDouble() + " " + point.path("volumeKg").asDouble()).isEqualTo("60.0 80.0 1170.0");
        assertThat(point.path("sets")).hasSize(1);
        assertThat(stages(point.at("/sets/0"))).isEqualTo("60x10 45x8 35x6");
    }

    /** 80 × 8 is 101.3 kg of 1RM, and the 60 × 22 after it would be 104.0. */
    @Test
    void onlyTheFirstStageMakesARecord() throws Exception {
        JsonNode session = api.free(owner, bench);
        JsonNode set = api.ok(write(session, session.at("/exercises/0/sets/0")), drop("80", 8, "60x22"), owner);
        assertThat(set.path("estimatedOneRepMaxKg").asDouble()).isEqualTo(101.3);
        api.finish(owner, session);
        today.setDay("2026-12-26");
        JsonNode next = api.free(owner, bench);
        assertThat(next.at("/exercises/0/bestBefore/estimatedOneRepMaxKg").asDouble()).isEqualTo(101.3);
        JsonNode better = api.did(owner, next, 0, 0, "78", 9);
        assertThat(better.at("/record/type").asString() + " " + better.at("/record/previousKg").asDouble()).as("101.4 kg").isEqualTo("ESTIMATED_ONE_REP_MAX 101.3");
        api.finish(owner, next);
        JsonNode evolution = api.ok(get(EVOLUTION).param("startDate", "2026-12-25"), null, owner);
        assertThat(evolution.path("exercises").get(0).path("sessions").valueStream().map(s -> s.path("estimatedOneRepMaxKg").asDouble())).containsExactly(101.3, 101.4);
        assertThat(evolution.path("records")).hasSize(1);
    }

    @Test
    void theRoutinePlansThemFromTheLastTimeOrWithTwentyPercentLess() throws Exception {
        JsonNode last = api.create(ROUTINES, routineOf(planned(bench, 2, 8, 10, "'dropSet':{'sets':'LAST','drops':2},'progression':{'rule':'DOUBLE'}"),
            planned(squat, 2, 8, 10, "'dropSet':{'sets':'ALL','drops':1}")), owner);
        JsonNode first = api.startOf(owner, last);
        assertThat(all(first, 0)).as("without a weight yet").isEqualTo("nullx8 | nullx8 nullx8 nullx8");
        assertThat(all(first, 1)).isEqualTo("nullx8 nullx8 | nullx8 nullx8");
        api.did(owner, first, 0, 0, "60", 10);
        api.ok(write(first, first.at("/exercises/0/sets/1")), drop("60", 10, "47.5x3"), owner);
        api.did(owner, first, 1, 0, "60", 10);
        api.finish(owner, first);

        JsonNode second = api.startOf(owner, last);
        assertThat(stages(second.at("/exercises/0/last/sets/1"))).as("to compare with").isEqualTo("60x10 47.5x3");
        assertThat(all(second, 0)).as("the one of the last time, and 20% less").isEqualTo("60x10 | 60x10 47.5x3 37.5x3");
        assertThat(all(second, 1)).isEqualTo("60x10 47.5x10 | 60x10 47.5x10");
        assertThat(second.at("/exercises/0/suggestion/outcome").asString()).as("the 3 repetitions of the reduction do not hold it").isEqualTo("PROGRESS");
        assertThat(stages(api.ok(get(ROUTINES), null, owner).at("/0/workouts/0/exercises/0/last/sets/1"))).isEqualTo("60x10 47.5x3");

        api.did(owner, second, 0, 0, "60", 10);
        JsonNode swapped = api.now(owner, second, put(at(second) + "/exercises/" + second.at("/exercises/0/id")),
            "{\"exercise\":" + choice("CATALOG " + api.catalog("rosca")) + "}");
        assertThat(all(swapped, 1)).as("the drop set that was still to do").isEqualTo("nullx10 nullx10 nullx10");
    }

    /** The whole set is one write: the same version, the same answer when it is sent again. */
    @Test
    void theStagesAreSavedWithTheirSet() throws Exception {
        JsonNode session = api.free(owner, bench), planned = session.at("/exercises/0/sets/0");
        JsonNode saved = api.ok(write(session, planned), drop("60", 10, "45x8"), owner);
        assertThat(saved.path("version").asLong()).isEqualTo(planned.path("version").asLong() + 1);
        assertThat(api.ok(write(session, planned), drop("60.0", 10, "45.00x8"), owner).path("version")).as("sent again, over the old version").isEqualTo(saved.path("version"));
        assertThat(api.refusal(write(session, planned), drop("60", 10, "45x7"), owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(write(session, saved), drop("60", 10, "45x7"), api.account())).isEqualTo("404 NOT_FOUND");
        assertThat(api.session(owner, session).at("/exercises/0/sets/0/version")).as("reading does not change it").isEqualTo(saved.path("version"));

        String sets = at(session) + "/exercises/" + session.at("/exercises/0/id") + "/sets", key = UUID.randomUUID().toString();
        JsonNode added = api.read(api.post(sets, key, drop("50", 10, "40x8"), owner));
        assertThat(api.read(api.post(sets, key, drop("50", 10, "40x8"), owner)).path("id")).isEqualTo(added.path("id"));
        assertThat(api.session(owner, session).at("/exercises/0/sets")).hasSize(4);
        assertThat(stages(api.ok(write(session, saved), done("WORKING", "60", 10), owner))).as("without them, it is a common set").isEqualTo("60x10");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "WORKING | 60   | true  | {'weightKg':60,'reps':8}                            | drops",
        "WORKING | 60   | true  | {'weightKg':45,'reps':8},{'weightKg':45,'reps':8}   | drops",
        "WORKING | 60   | false | {'weightKg':70,'reps':8}                            | drops",
        "WORKING | 0    | true  | {'weightKg':0,'reps':8}                             | drops",
        "WORKING | 60   | true  | {'weightKg':45}                                     | drops",
        "WORKING | 60   | true  | {'reps':8}                                          | drops",
        "WARMUP  | 60   | true  | {'weightKg':45,'reps':8}                            | drops",
        "WARMUP  | 60   | false | {'weightKg':45,'reps':8}                            | drops",
        "WORKING | 60   | true  | {'weightKg':4,'reps':8},{'weightKg':3,'reps':8},{'weightKg':2,'reps':8},{'weightKg':1,'reps':8} | drops",
        "WORKING | 60   | true  | null                                                | drops[0]",
        "WORKING | 60   | true  | {'weightKg':-1,'reps':8}                            | drops[0].weightKg",
        "WORKING | 60   | true  | {'weightKg':45.125,'reps':8}                        | drops[0].weightKg",
        "WORKING | 60   | true  | {'weightKg':45,'reps':0}                            | drops[0].reps",
        "WORKING | 60   | true  | {'weightKg':45,'reps':101}                          | drops[0].reps",
    })
    void anInvalidDropSetIsRefused(String type, String kg, boolean done, String drops, String field) throws Exception {
        JsonNode session = api.free(owner, bench);
        String body = ("{'type':'" + type + "','weightKg':" + kg + ",'reps':10,'done':" + done + ",'drops':[" + drops.strip() + "]}").replace('\'', '"');
        assertThat(api.refusal(write(session, session.at("/exercises/0/sets/0")), body, owner)).isEqualTo("400 INVALID_REQUEST " + field);
        assertThat(api.session(owner, session)).isEqualTo(session);
    }

    /** The previous version writes the set without knowing its reductions: it may make it a warm-up, or done with one still blank. */
    @Test
    void whatThePreviousVersionWritesCanStillBeRead() throws Exception {
        JsonNode session = api.startOf(owner, api.create(ROUTINES, routineOf(planned(bench, 2, 8, 10, "'dropSet':{'sets':'ALL','drops':1}")), owner));
        db.update("update health_workout_set set type='WARMUP', weight_kg=30, completed_at=now() where id=?", session.at("/exercises/0/sets/0/id").asLong());
        db.update("update health_workout_set set weight_kg=60, completed_at=now() where id=?", session.at("/exercises/0/sets/1/id").asLong());
        JsonNode totals = api.session(owner, session).path("totals");
        assertThat(totals.path("volumeKg").asDouble() + " " + totals.path("effectiveSets").asInt()).isEqualTo("480.0 1");
        assertThat(api.finish(owner, session).path("outcome").asString()).isEqualTo("SAVED");
    }

    /** A set done, with its reductions as "45x8". */
    private static String drop(String kg, int reps, String... stages) {
        String drops = Arrays.stream(stages).map(s -> "{\"weightKg\":" + s.split("x")[0] + ",\"reps\":" + s.split("x")[1] + "}").collect(Collectors.joining(","));
        return done("WORKING", kg, reps).replace("}", ",\"drops\":[" + drops + "]}");
    }

    private static String stages(JsonNode set) {
        return stage(set) + set.path("drops").valueStream().map(drop -> " " + stage(drop)).collect(Collectors.joining());
    }

    private static String stage(JsonNode stage) {
        return (stage.path("weightKg").isNull() ? null : stage.path("weightKg").decimalValue().stripTrailingZeros().toPlainString()) + "x" + stage.path("reps");
    }

    private static String all(JsonNode session, int exercise) {
        return session.path("exercises").get(exercise).path("sets").valueStream().map(HealthDropSetsPostgresTest::stages).collect(Collectors.joining(" | "));
    }
}
