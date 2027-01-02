package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #324: what the sets done are worth — records, volume and recovery — and that nothing rewrites them later. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-history-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-history-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@PostgresTest
@ExtendWith(OutputCaptureExtension.class)
class HealthWorkoutHistoryPostgresTest {
    private static final String RECOVERY = "/api/v1/health/workouts/recovery";
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory emf;
    private Account owner;
    private String bench;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-20");
        owner = api.account();
        bench = "CATALOG " + api.catalog("supino reto com barra");
    }

    /** The example of the spec: 77.5 kg before, 80 kg × 9 now, and 80 kg again. */
    @Test
    void aNewWeightIsARecordOnceAndTheFirstTimeIsToldApart() throws Exception {
        JsonNode first = api.free(owner, bench);
        assertThat(first.at("/exercises/0/bestBefore").isNull()).isTrue();
        JsonNode opening = api.did(owner, first, 0, 0, "77.5", 10);
        assertThat(opening.at("/record/type").asString()).isEqualTo("FIRST");
        assertThat(opening.at("/record/previousKg").isNull()).isTrue();
        api.finish(owner, first);

        JsonNode second = api.free(owner, bench);
        JsonNode record = api.did(owner, second, 0, 0, "80", 9);
        assertThat(record.at("/record/type").asString()).isEqualTo("WEIGHT");
        assertThat(record.at("/record/valueKg").asDouble()).isEqualTo(80);
        assertThat(record.at("/record/previousKg").asDouble()).isEqualTo(77.5);
        assertThat(api.did(owner, second, 0, 1, "80", 9).path("record").isNull()).isTrue();
        JsonNode eight = api.did(owner, second, 0, 2, "80", 8);
        assertThat(eight.path("estimatedOneRepMaxKg").asDouble()).isEqualTo(101.3);
        assertThat(eight.path("record").isNull()).isTrue();
        api.finish(owner, second);

        JsonNode history = api.ok(get(SESSIONS), null, owner).path("content");
        assertThat(history.get(0).path("records")).singleElement().satisfies(r -> assertThat(r.at("/record/previousKg").asDouble()).isEqualTo(77.5));
        assertThat(history.get(1).path("records")).as("the first time beat nothing").isEmpty();
    }

    @Test
    void aWarmupGivesNoRecordVolumeOrFatigue() throws Exception {
        JsonNode session = api.free(owner, bench);
        JsonNode warmup = api.ok(write(session, session.at("/exercises/0/sets/0")), done("WARMUP", "200", 10), owner);
        assertThat(warmup.path("record").isNull() && warmup.path("estimatedOneRepMaxKg").isNull()).isTrue();
        assertThat(recovery("CHEST")).isEqualTo("100.0 READY");
        JsonNode now = api.session(owner, session);
        assertThat(now.at("/totals/volumeKg").asDouble()).isZero();
        assertThat(now.at("/totals/effectiveSets").asInt()).isZero();
        assertThat(api.did(owner, session, 0, 1, "60", 10).at("/record/type").asString()).as("the 200 kg do not count").isEqualTo("FIRST");
    }

    /** Records are read from the sets, so a wrong one never survives its correction. */
    @Test
    void correctingOrRemovingASetMovesTheRecordsWithIt() throws Exception {
        JsonNode first = api.free(owner, bench);
        api.did(owner, first, 0, 0, "80", 8);
        first = api.finish(owner, first).path("session");
        JsonNode second = api.free(owner, bench);
        JsonNode typo = api.did(owner, second, 0, 0, "800", 8);
        api.did(owner, second, 0, 1, "85", 8);
        assertThat(records(second)).containsExactly("WEIGHT 80.0", null, null);
        JsonNode corrected = api.ok(write(second, typo), done("WORKING", "82.5", 8), owner);
        assertThat(records(second)).containsExactly("WEIGHT 80.0", "WEIGHT 82.5", null);
        api.send(delete(at(second) + "/sets/" + corrected.path("id")).header("If-Match", match(corrected.path("version").asLong())), null, owner);
        assertThat(records(second)).containsExactly("WEIGHT 80.0", null);
        api.send(delete(at(first)).header("If-Match", match(first.path("version").asLong())), null, owner);
        assertThat(records(second)).as("without the past, it is the first time").containsExactly("FIRST null", null);
    }

    /** 12 sets for the chest 18 hours ago, 8 of them with the triceps in support, and the quadriceps 4 days ago. */
    @Test
    void theRecoveryMatchesTheExampleOfTheSpec() throws Exception {
        String press = custom("Supino", "CHEST", "\"TRICEPS\""), fly = custom("Crucifixo", "CHEST", ""), legs = custom("Leg", "QUADS", "");
        today.set("2026-12-21T12:00:00Z");
        train(legs, 5);
        today.set("2026-12-24T18:00:00Z");
        JsonNode chest = api.free(owner, press, fly);
        fill(chest, 0, 8);
        fill(chest, 1, 4);
        api.finish(owner, chest);
        today.set("2026-12-25T12:00:00Z");
        assertThat(recovery("CHEST")).isEqualTo("25.0 FATIGUED");
        assertThat(recovery("TRICEPS")).isEqualTo("37.5 RECOVERING");
        assertThat(recovery("QUADS")).isEqualTo("100.0 READY");
        JsonNode all = api.ok(get(RECOVERY), null, owner);
        assertThat(all.path("muscles")).hasSize(10);
        assertThat(all.at("/muscles/0/session/equivalentSets").asDouble()).isEqualTo(12);
        assertThat(all.at("/muscles/0/session/windowHours").asDouble()).isEqualTo(72);
        assertThat(api.ok(get(RECOVERY), null, api.account()).path("muscles")).as("of another account").allMatch(m -> m.path("band").asString().equals("READY"));
    }

    @Test
    void editingACustomExerciseChangesOnlyWhatComesNext() throws Exception {
        String row = custom("Remada", "BACK", "\"BICEPS\"");
        JsonNode saved = train(row, 2);
        String fatigue = recovery("BACK");
        api.ok(put(CUSTOM + "/" + row.split(" ")[1]).header("If-Match", match(0)), "{\"name\":\"Rosca\",\"primaryMuscle\":\"BICEPS\",\"equipment\":\"CABLE\"}", owner);
        JsonNode after = api.session(owner, saved);
        assertThat(after.at("/exercises/0/exercise/name").asString() + " " + after.at("/exercises/0/exercise/primaryMuscle").asString()).isEqualTo("Remada BACK");
        assertThat(after.path("totals")).isEqualTo(saved.path("totals"));
        assertThat(recovery("BACK")).isEqualTo(fatigue).isEqualTo("0.0 FATIGUED");
        JsonNode next = api.free(owner, row);
        assertThat(next.at("/exercises/0/exercise/name").asString()).isEqualTo("Rosca");
        assertThat(next.at("/exercises/0/bestBefore/weightKg").asDouble()).as("still the same exercise").isEqualTo(50);
    }

    /** The rule of the spec: it leaves the library, and the history and the workout under way keep it. */
    @Test
    void deletingAUsedCustomExerciseLosesNothingOfTheHistory() throws Exception {
        String row = custom("Remada", "BACK", "\"BICEPS\"");
        long id = Long.parseLong(row.split(" ")[1]);
        JsonNode saved = train(row, 2), open = api.free(owner, row);
        db.update("update health_custom_exercise set note='N', link='https://example.invalid/a' where id=?", id);
        String fatigue = recovery("BACK");
        assertThat(api.send(delete(CUSTOM + "/" + id).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);

        assertThat(api.refusal(get(CUSTOM + "/" + id), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.ok(get(EXERCISES).param("q", "remada"), null, owner).path("content")).noneMatch(e -> e.path("source").asString().equals("CUSTOM"));
        assertThat(db.queryForMap("select deleted_at is not null gone, note, link from health_custom_exercise where id=?", id))
            .containsEntry("gone", true).containsEntry("note", null).containsEntry("link", null);
        JsonNode after = api.session(owner, saved);
        assertThat(after.path("totals")).isEqualTo(saved.path("totals"));
        assertThat(after.at("/exercises/0/sets")).isEqualTo(saved.at("/exercises/0/sets"));
        assertThat(after.at("/exercises/0/exercise/name").asString()).isEqualTo("Remada");
        assertThat(recovery("BACK")).isEqualTo(fatigue);
        JsonNode heavier = api.did(owner, open, 0, 0, "60", 8);
        assertThat(heavier.at("/record/previousKg").asDouble()).as("the workout under way goes on").isEqualTo(50);
        api.finish(owner, open);
        assertThat(api.ok(get(SESSIONS), null, owner).path("content")).hasSize(2);

        assertThat(api.refusal(post(SESSIONS + "/" + api.start(owner, "{}").path("id") + "/exercises").header("Idempotency-Key", UUID.randomUUID().toString()), choices(row), owner))
            .as("but it cannot be chosen again").isEqualTo("404 NOT_FOUND");
        assertThatThrownBy(() -> db.update("delete from health_custom_exercise where id=?", id))
            .as("the database keeps it too").isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("fk_health_session_exercise_custom");
    }

    @Test
    void changingOrDeletingTheRoutineLeavesItsSessionsAsTheyWere() throws Exception {
        JsonNode routine = api.create(ROUTINES, "{\"name\":\"PPL\",\"mode\":\"SEQUENTIAL\",\"workouts\":[{\"name\":\"Push\",\"exercises\":[{\"exercise\":" + choice(bench)
            + ",\"sets\":1,\"repsMin\":8,\"repsMax\":10}]}]}", owner);
        JsonNode open = api.start(owner, "{\"workoutId\":" + routine.at("/workouts/0/id") + "}");
        api.did(owner, open, 0, 0, "80", 8);
        JsonNode saved = api.finish(owner, open).path("session");
        assertThat(saved.path("routineId")).isEqualTo(routine.path("id"));
        JsonNode edited = api.ok(put(ROUTINES + "/" + routine.path("id")).header("If-Match", match(routine.path("version").asLong())),
            "{\"name\":\"Outra\",\"mode\":\"SEQUENTIAL\",\"workouts\":[{\"id\":" + routine.at("/workouts/0/id") + ",\"name\":\"Renomeado\"}]}", owner);
        assertThat(api.session(owner, saved)).isEqualTo(saved);
        assertThat(api.send(delete(ROUTINES + "/" + routine.path("id")).header("If-Match", match(edited.path("version").asLong())), null, owner).getStatus()).isEqualTo(204);
        JsonNode after = api.session(owner, saved);
        assertThat(after.path("workoutId").isNull() && after.path("routineId").isNull()).isTrue();
        assertThat(after.path("name").asString()).isEqualTo("Push");
        assertThat(after.path("exercises")).isEqualTo(saved.path("exercises"));
        assertThat(after.path("version")).isEqualTo(saved.path("version"));
    }

    /** One per exercise, in every workout, whatever its source. */
    @Test
    void theFixedNoteFollowsTheExercise() throws Exception {
        String note = EXERCISES + "/catalog/" + bench.split(" ")[1] + "/note";
        JsonNode first = api.ok(put(note).header("If-Match", match(0)), "{\"note\":\" Banco no 3 \"}", owner);
        assertThat(first.path("text").asString()).isEqualTo("Banco no 3");
        assertThat(api.refusal(put(note).header("If-Match", match(0)), "{\"note\":\"X\"}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(put(note), "{\"note\":\"X\"}", owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(put(note).header("If-Match", match(1)), "{\"note\":\"" + "x".repeat(501) + "\"}", owner)).isEqualTo("400 INVALID_REQUEST note");
        assertThat(api.refusal(put(EXERCISES + "/catalog/999999999/note").header("If-Match", match(0)), "{\"note\":\"X\"}", owner)).isEqualTo("404 NOT_FOUND");
        assertThat(api.free(owner, bench).at("/exercises/0/note")).isEqualTo(first);
        assertThat(api.free(api.account(), bench).at("/exercises/0/note/text").isNull()).as("only for its owner").isTrue();
        JsonNode blank = api.ok(put(note).header("If-Match", match(first.path("version").asLong())), "{\"note\":\" \"}", owner);
        assertThat(blank.path("text").isNull()).isTrue();

        String own = custom("Remada", "BACK", "");
        String ownNote = CUSTOM + "/" + own.split(" ")[1] + "/note";
        assertThat(api.ok(put(ownNote).header("If-Match", match(0)), "{\"note\":\"Pegada\"}", owner).path("version").asLong()).isEqualTo(1);
        assertThat(api.ok(get(CUSTOM + "/" + own.split(" ")[1]), null, owner).path("note").asString()).isEqualTo("Pegada");
        assertThat(api.refusal(put(ownNote).header("If-Match", match(1)), "{\"note\":\"X\"}", api.account())).isEqualTo("404 NOT_FOUND");
    }

    @Test
    void theSessionAndTheHistoryReadInAFixedNumberOfQueries() throws Exception {
        List<String> library = new ArrayList<>();
        api.ok(get(EXERCISES).param("size", "20"), null, owner).path("content").forEach(e -> library.add("CATALOG " + e.path("id")));
        String own = custom("Remada", "BACK", "");
        JsonNode small = train(own, 1);
        api.did(owner, api.free(owner, library.getFirst(), own), 0, 0, "50", 8);
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long current = queries(stats, SESSIONS + "/current"), history = queries(stats, SESSIONS);
        api.finish(owner, api.ok(get(SESSIONS + "/current"), null, owner).path("session"));
        for (int i = 0; i < 3; i++) {
            JsonNode big = api.free(owner, library.toArray(String[]::new));
            for (int e = 0; e < library.size(); e++) for (int s = 0; s < 3; s++) api.did(owner, big, e, s, "5" + i, 8);
            if (i < 2) api.finish(owner, big);
        }
        assertThat(queries(stats, SESSIONS + "/current")).as("2 exercises or 20").isEqualTo(current).isLessThanOrEqualTo(10);
        assertThat(queries(stats, SESSIONS)).as("1 session or 4").isEqualTo(history).isLessThanOrEqualTo(6);
        JsonNode page = api.ok(get(SESSIONS).param("size", "2"), null, owner);
        assertThat(page.path("content")).hasSize(2);
        assertThat(api.ok(get(SESSIONS).param("size", "2").param("page", "1"), null, owner).path("content").get(1).path("id")).isEqualTo(small.path("id"));
        assertThat(api.refusal(get(SESSIONS).param("size", "101"), null, owner)).startsWith("400 INVALID_REQUEST");
    }

    @Test
    void loadsNotesAndExerciseNamesNeverReachTheLog(CapturedOutput output) throws Exception {
        String secret = "nome-" + UUID.randomUUID(), note = "nota-" + UUID.randomUUID();
        String own = custom(secret, "BACK", "");
        api.ok(put(CUSTOM + "/" + own.split(" ")[1] + "/note").header("If-Match", match(0)), "{\"note\":\"" + note + "\"}", owner);
        JsonNode session = api.free(owner, own);
        JsonNode set = session.at("/exercises/0/sets/0");
        api.ok(write(session, set), done("WORKING", "73.91", 8), owner);
        api.send(write(session, set), done("WORKING", "73.92", 8), owner);
        api.send(write(session, set), done("WORKING", "7391.5", 8), owner);
        api.send(write(session, set), "{\"type\":\"WORKING\",\"weightKg\":73.91", owner);
        api.send(put(CUSTOM + "/" + own.split(" ")[1] + "/note").header("If-Match", match(0)), "{\"note\":\"" + note + "\"}", owner);
        api.finish(owner, session);
        assertThat(output.getAll()).doesNotContain(secret, note, "73.91", "73.92", "7391.5");
    }

    private String custom(String name, String muscle, String secondary) throws Exception {
        return "CUSTOM " + api.exercise(owner, "{\"name\":\"" + name + "\",\"primaryMuscle\":\"" + muscle + "\",\"secondaryMuscles\":[" + secondary + "],\"equipment\":\"MACHINE\"}").path("id");
    }

    private JsonNode train(String exercise, int sets) throws Exception {
        JsonNode session = api.free(owner, exercise);
        fill(session, 0, sets);
        return api.finish(owner, session).path("session");
    }

    /** Adds this many sets of 50 kg already done; the planned ones are left to do. */
    private void fill(JsonNode session, int exercise, int sets) throws Exception {
        for (int i = 0; i < sets; i++)
            api.create(at(session) + "/exercises/" + session.path("exercises").get(exercise).path("id") + "/sets", done("WORKING", "50", 8), owner);
    }

    private String recovery(String muscle) throws Exception {
        for (JsonNode m : api.ok(get(RECOVERY), null, owner).path("muscles"))
            if (m.path("muscle").asString().equals(muscle)) return m.path("recoveryPercent").asDouble() + " " + m.path("band").asString();
        throw new AssertionError(muscle);
    }

    private List<String> records(JsonNode session) throws Exception {
        List<String> all = new ArrayList<>();
        api.session(owner, session).at("/exercises/0/sets").forEach(s -> all.add(s.path("record").isNull() ? null
            : s.at("/record/type").asString() + " " + (s.at("/record/previousKg").isNull() ? null : s.at("/record/previousKg").asDouble())));
        return all;
    }

    private long queries(Statistics stats, String path) throws Exception {
        stats.clear();
        api.ok(get(path), null, owner);
        return stats.getPrepareStatementCount();
    }
}
