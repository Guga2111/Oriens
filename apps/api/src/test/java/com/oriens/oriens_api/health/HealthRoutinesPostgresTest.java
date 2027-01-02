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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #324: the routines of an account, their templates and the next workout, over the HTTP API. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-routines-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-routines-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@PostgresTest
class HealthRoutinesPostgresTest {
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory emf;
    private Account owner;
    private long bench, squat;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        bench = api.catalog("supino reto com barra");
        squat = api.catalog("agachamento livre com barra");
    }

    @Test
    void aRoutineIsCreatedReadAndBecomesTheActiveOne() throws Exception {
        JsonNode first = api.create(ROUTINES, routine("  PPL ", "SEQUENTIAL", workout(null, "Push", "", plan(bench, 4, 8, 10)), workout(null, "Legs", "", plan(squat, 3, 6, 8))), owner);
        assertThat(first.path("name").asString()).isEqualTo("PPL");
        assertThat(first.path("active").asBoolean()).isTrue();
        assertThat(names(first)).containsExactly("Push", "Legs");
        JsonNode exercise = first.at("/workouts/0/exercises/0");
        assertThat(exercise.at("/exercise/source").asString()).isEqualTo("CATALOG");
        assertThat(exercise.at("/exercise/id").asLong()).isEqualTo(bench);
        assertThat(exercise.at("/exercise/thumbnailUrl").asString()).endsWith("-poster.webp");
        assertThat(exercise.path("sets").asInt() + " " + exercise.path("repsMin").asInt() + " " + exercise.path("repsMax").asInt()).isEqualTo("4 8 10");
        assertThat(exercise.path("last").isNull()).as("never done").isTrue();
        assertThat(first.at("/next/workoutId")).isEqualTo(first.at("/workouts/0/id"));

        JsonNode second = simple("Full Body");
        assertThat(second.path("active").asBoolean()).isTrue();
        JsonNode all = list();
        assertThat(all).extracting(r -> r.path("name").asString() + " " + r.path("active").asBoolean()).containsExactly("Full Body true", "PPL false");

        JsonNode back = api.ok(put(path(first) + "/activation"), null, owner);
        assertThat(back.path("active").asBoolean()).isTrue();
        assertThat(back.path("version")).as("choosing is not an edit").isEqualTo(first.path("version"));
        assertThat(api.ok(put(path(first) + "/activation"), null, owner)).as("can be repeated").isEqualTo(back);
        assertThat(actives()).isEqualTo(1);

        assertThat(api.send(remove(first), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.refusal(get(path(first)), null, owner)).isEqualTo("404 NOT_FOUND");
        assertThat(list()).as("the other takes its place").singleElement().satisfies(r -> assertThat(r.path("active").asBoolean()).isTrue());
    }

    @Test
    void theDatabaseRefusesASecondActiveRoutine() throws Exception {
        simple("A");
        assertThatThrownBy(() -> db.update("insert into health_workout_routine(user_id,name,mode,active,created_at) values(?,'B','SEQUENTIAL',true,now())", owner.id()))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_health_workout_routine_active");
    }

    /** The three of the spec, each with real exercises of the catalogue. */
    @Test
    void everyTemplateCanBeSavedAsItComes() throws Exception {
        JsonNode templates = api.ok(get("/api/v1/health/workouts/routine-templates"), null, owner);
        assertThat(templates).extracting(t -> t.path("key").asString() + " " + t.path("mode").asString())
            .containsExactly("PPL SEQUENTIAL", "UPPER_LOWER FIXED_DAYS", "FULL_BODY FIXED_DAYS");
        for (JsonNode template : templates) {
            List<String> workouts = new ArrayList<>();
            for (JsonNode w : template.path("workouts")) {
                assertThat(w.path("exercises")).as(w.path("name").asString()).hasSizeGreaterThanOrEqualTo(5);
                String days = join(w.path("weekdays"));
                workouts.add(workout(null, w.path("name").asString(), days, plans(w).toArray(String[]::new)));
            }
            JsonNode saved = api.create(ROUTINES, routine(template.path("name").asString(), template.path("mode").asString(), workouts.toArray(String[]::new)), owner);
            assertThat(names(saved)).isEqualTo(names(template));
        }
    }

    @Test
    void anEditKeepsTheWorkoutsThatComeWithTheirIdAndDropsTheOthers() throws Exception {
        JsonNode created = api.create(ROUTINES, routine("PPL", "SEQUENTIAL", workout(null, "Push", "", plan(bench, 4, 8, 10)),
            workout(null, "Pull", ""), workout(null, "Legs", "", plan(squat, 3, 6, 8))), owner);
        long push = created.at("/workouts/0/id").asLong(), legs = created.at("/workouts/2/id").asLong();
        JsonNode edited = api.ok(edit(created), routine("Pernas primeiro", "SEQUENTIAL", workout(legs, "Pernas", "", plan(squat, 5, 5, 5), plan(bench, 1, 1, 1)),
            workout(null, "Braços", ""), workout(push, "Push", "", plan(bench, 4, 8, 10))), owner);
        assertThat(names(edited)).containsExactly("Pernas", "Braços", "Push");
        assertThat(edited.at("/workouts/0/id").asLong()).isEqualTo(legs);
        assertThat(edited.at("/workouts/2/id").asLong()).isEqualTo(push);
        assertThat(edited.at("/workouts/0/exercises")).hasSize(2);
        assertThat(api.ok(get(path(created)), null, owner)).isEqualTo(edited);

        JsonNode onlyInside = api.ok(edit(edited), routine("Pernas primeiro", "SEQUENTIAL", workout(legs, "Pernas", "", plan(squat, 4, 5, 5))), owner);
        assertThat(onlyInside.path("version").asLong()).as("the version guards the exercises too").isGreaterThan(edited.path("version").asLong());
        for (MockHttpServletRequestBuilder stale : List.of(edit(edited), remove(edited)))
            assertThat(api.refusal(stale, routine("X", "SEQUENTIAL", workout(null, "X", "")), owner)).isEqualTo("409 VERSION_CONFLICT version");
        for (MockHttpServletRequestBuilder open : List.of(put(path(created)), delete(path(created))))
            assertThat(api.refusal(open, routine("X", "SEQUENTIAL", workout(null, "X", "")), owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.ok(get(path(created)), null, owner)).isEqualTo(onlyInside);
    }

    @Test
    void repeatingTheRequestWithTheSameKeyCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString(), body = routine("A", "SEQUENTIAL", workout(null, "T", "", plan(bench, 3, 8, 8)));
        JsonNode first = api.read(api.post(ROUTINES, key, body, owner));
        assertThat(api.read(api.post(ROUTINES, key, body, owner))).isEqualTo(first);
        assertThat(list()).hasSize(1);
        assertThat(api.post(ROUTINES, key, body.replace("\"A\"", "\"B\""), owner).getStatus()).isEqualTo(409);
        assertThat(api.refusal(post(ROUTINES), body, owner)).isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
        api.send(remove(first), null, owner);
        assertThat(api.post(ROUTINES, key, body, owner).getStatus()).as("already deleted").isEqualTo(410);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{'name':' ','mode':'SEQUENTIAL','workouts':[{'name':'T'}]}                                       | 400 INVALID_REQUEST name",
        "{'name':'A','workouts':[{'name':'T'}]}                                                           | 400 INVALID_REQUEST mode",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[]}                                                   | 400 INVALID_REQUEST workouts",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':''}]}                                        | 400 INVALID_REQUEST workouts[0].name",
        "{'name':'A','mode':'FIXED_DAYS','workouts':[{'name':'T','weekdays':[]}]}                         | 400 INVALID_REQUEST workouts",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':'T','weekdays':[1]}]}                        | 400 INVALID_REQUEST workouts",
        "{'name':'A','mode':'FIXED_DAYS','workouts':[{'name':'T','weekdays':[8]}]}                        | 400 INVALID_REQUEST workouts[0].weekdays[0]",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':'T','exercises':[@,@]}]}                     | 400 INVALID_REQUEST workouts",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':'T','exercises':[{'exercise':{'source':'CATALOG','id':1},'sets':0,'repsMin':8,'repsMax':8}]}]}  | 400 INVALID_REQUEST workouts[0].exercises[0].sets",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':'T','exercises':[{'exercise':{'source':'CATALOG','id':1},'sets':3,'repsMin':9,'repsMax':8}]}]}  | 400 INVALID_REQUEST workouts",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'name':'T','exercises':[{'exercise':{'source':'CATALOG','id':999999999},'sets':3,'repsMin':8,'repsMax':8}]}]} | 404 NOT_FOUND",
        "{'name':'A','mode':'SEQUENTIAL','workouts':[{'id':999999999,'name':'T'}]}                        | 404 NOT_FOUND",
        "{'name':'A','mode':'SEQUENTIAL','active':true,'workouts':[{'name':'T'}]}                         | 400 INVALID_REQUEST"
    })
    void anInvalidRoutineIsRefused(String body, String refusal) throws Exception {
        String sent = body.replace('\'', '"').replace("@", plan(bench, 3, 8, 8));
        assertThat(api.refusal(post(ROUTINES).header("Idempotency-Key", UUID.randomUUID().toString()), sent, owner)).isEqualTo(refusal.strip());
        assertThat(list()).isEmpty();
    }

    @Test
    void anAccountKeepsUpToTwentyRoutines() throws Exception {
        for (int i = 0; i < 20; i++) simple("Ficha " + i);
        assertThat(api.refusal(post(ROUTINES).header("Idempotency-Key", UUID.randomUUID().toString()), routine("Mais uma", "SEQUENTIAL", workout(null, "T", "")), owner))
            .isEqualTo("422 ROUTINE_LIMIT");
        assertThat(list()).hasSize(20);
    }

    @Test
    void aRoutineOfAnotherAccountIsNotFoundAndNothingOfItCanBeLinked() throws Exception {
        Account other = api.account();
        JsonNode theirs = simple("Deles");
        long theirWorkout = theirs.at("/workouts/0/id").asLong();
        long theirExercise = api.exercise(owner, "Remada", "BACK", "MACHINE").path("id").asLong();
        JsonNode mine = api.create(ROUTINES, routine("Minha", "SEQUENTIAL", workout(null, "T", "")), other);
        String body = routine("X", "SEQUENTIAL", workout(null, "X", ""));

        for (var attempt : List.of(get(path(theirs)), edit(theirs), remove(theirs), put(path(theirs) + "/activation")))
            assertThat(api.refusal(attempt, body, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(ROUTINES + "/999999999").header("If-Match", match(0)), body, other)).as("like an unknown id").isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(edit(mine), routine("X", "SEQUENTIAL", workout(theirWorkout, "X", "")), other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(edit(mine), routine("X", "SEQUENTIAL", workout(null, "X", "", custom(theirExercise))), other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.ok(get(path(theirs)), null, owner)).isEqualTo(theirs);
        assertThat(api.ok(get(path(mine)), null, other)).as("a refused edit changes nothing").isEqualTo(mine);
        assertThat(api.ok(get(ROUTINES), null, other)).hasSize(1);

        assertThatThrownBy(() -> db.update("insert into health_routine_exercise(user_id,workout_id,position,custom_exercise_id,sets,reps_min,reps_max) values(?,?,0,?,3,8,8)",
            other.id(), mine.at("/workouts/0/id").asLong(), theirExercise)).as("nor in the database").hasMessageContaining("fk_health_routine_exercise_custom");
    }

    /** Two sessions of the first workout in a row, then the edit and the removal of workouts. */
    @Test
    void finishingASessionAdvancesTheRotation() throws Exception {
        JsonNode routine = api.create(ROUTINES, routine("PPL", "SEQUENTIAL", workout(null, "A", "", plan(bench, 1, 8, 8)),
            workout(null, "B", "", plan(bench, 1, 8, 8)), workout(null, "C", "", plan(bench, 1, 8, 8))), owner);
        assertThat(next(routine)).isEqualTo("A");
        today.set("2026-12-25T21:00:00Z");
        JsonNode a = train(routine, "A");
        assertThat(next(routine)).isEqualTo("B");
        assertThat(list().get(0).at("/workouts/0/lastStartedAt").asString()).isEqualTo("2026-12-25T21:00:00Z");
        train(routine, "B");
        assertThat(next(routine)).isEqualTo("C");
        JsonNode c = train(routine, "C");
        assertThat(next(routine)).as("around").isEqualTo("A");
        api.send(delete(SESSIONS + "/" + c.path("id").asLong()).header("If-Match", match(c.path("version").asLong())), null, owner);
        assertThat(next(routine)).as("without the session, the rotation goes back").isEqualTo("C");

        JsonNode open = api.create(SESSIONS, "{\"workoutId\":" + workoutId(routine, "C") + "}", owner);
        assertThat(next(routine)).as("one under way does not advance it").isEqualTo("C");
        api.ok(post(SESSIONS + "/" + open.path("id").asLong() + "/finish").header("If-Match", match(open.path("version").asLong())), null, owner);
        assertThat(next(routine)).as("nor does a discarded one").isEqualTo("C");

        JsonNode edited = api.ok(edit(routine), routine("PPL", "SEQUENTIAL", workout(workoutId(routine, "C"), "C", ""), workout(workoutId(routine, "A"), "A", ""), workout(null, "D", "")), owner);
        assertThat(next(edited)).as("B left, so the last one is A").isEqualTo("D");
        assertThat(api.ok(get(SESSIONS + "/" + a.path("id").asLong()), null, owner).path("name").asString()).isEqualTo("A");
    }

    /** 25/12/2026 is a Friday. At 22:30 in Recife it is already Saturday in UTC. */
    @Test
    void theFixedDaysFollowTheCalendarOfRecife() throws Exception {
        JsonNode routine = api.create(ROUTINES, routine("UL", "FIXED_DAYS", workout(null, "Upper", "4,1", plan(bench, 1, 8, 8)), workout(null, "Lower", "2,5,5", plan(squat, 1, 8, 8))), owner);
        assertThat(join(routine.at("/workouts/1/weekdays"))).as("once each, in order").isEqualTo("2,5");
        today.set("2026-12-26T01:30:00Z");
        assertThat(next(routine)).isEqualTo("Lower");
        assertThat(list().get(0).at("/next/day").asString()).isEqualTo("2026-12-25");
        train(routine, "Lower");
        assertThat(next(routine)).isEqualTo("Upper");
        assertThat(list().get(0).at("/next/day").asString()).isEqualTo("2026-12-28");
    }

    @Test
    void aDeletedCustomExerciseLeavesTheRoutines() throws Exception {
        JsonNode exercise = api.exercise(owner, "Remada", "BACK", "MACHINE");
        long id = exercise.path("id").asLong();
        JsonNode routine = api.create(ROUTINES, routine("A", "SEQUENTIAL", workout(null, "T", "", plan(bench, 3, 8, 8), custom(id), plan(squat, 3, 8, 8))), owner);
        assertThat(routine.at("/workouts/0/exercises")).hasSize(3);
        assertThat(api.send(delete(CUSTOM + "/" + id).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.ok(get(path(routine)), null, owner).at("/workouts/0/exercises")).extracting(e -> e.at("/exercise/id").asLong()).containsExactly(bench, squat);
        assertThat(db.queryForObject("select count(*) from health_custom_exercise where user_id=?", Long.class, owner.id())).as("never used, so nothing stays").isZero();
    }

    @Test
    void theRoutinesAndTheLastTimeOfEachExerciseReadInAFixedNumberOfQueries() throws Exception {
        List<Long> library = new ArrayList<>();
        api.ok(get(EXERCISES).param("size", "40"), null, owner).path("content").forEach(e -> library.add(e.path("id").asLong()));
        long own = api.exercise(owner, "Remada", "BACK", "MACHINE").path("id").asLong();
        JsonNode small = api.create(ROUTINES, routine("Um", "SEQUENTIAL", workout(null, "T", "", custom(own), plan(library.getFirst(), 1, 8, 8))), owner);
        train(small, "T");
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        long one = queries(stats);
        for (int r = 0; r < 4; r++) {
            int from = r * 10;
            JsonNode big = api.create(ROUTINES, routine("Ficha " + r, "SEQUENTIAL", IntStream.range(0, 5).mapToObj(w ->
                workout(null, "T" + w, "", plan(library.get(from + 2 * w), 2, 8, 8), plan(library.get(from + 2 * w + 1), 2, 8, 8))).toArray(String[]::new)), owner);
            for (int w = 0; w < 5; w++) train(big, "T" + w);
        }
        assertThat(queries(stats)).as("2 exercises or 42").isEqualTo(one).isLessThanOrEqualTo(10);
        assertThat(list().get(0).at("/workouts/4/exercises/1/last/sets/0/weightKg").asDouble()).isEqualTo(50);
    }

    /** One set of 50 kg in every exercise, and the end. */
    private JsonNode train(JsonNode routine, String workout) throws Exception {
        JsonNode session = api.create(SESSIONS, "{\"workoutId\":" + workoutId(routine, workout) + "}", owner);
        String path = SESSIONS + "/" + session.path("id").asLong();
        for (JsonNode exercise : session.path("exercises"))
            api.ok(put(path + "/sets/" + exercise.at("/sets/0/id").asLong()).header("If-Match", match(0)), "{\"type\":\"WORKING\",\"weightKg\":50,\"reps\":8,\"done\":true}", owner);
        return api.ok(post(path + "/finish").header("If-Match", match(session.path("version").asLong())), null, owner).path("session");
    }

    private String next(JsonNode routine) throws Exception {
        JsonNode now = api.ok(get(path(routine)), null, owner);
        for (JsonNode w : now.path("workouts")) if (w.path("id").equals(now.at("/next/workoutId"))) return w.path("name").asString();
        return null;
    }

    private static long workoutId(JsonNode routine, String name) {
        for (JsonNode w : routine.path("workouts")) if (w.path("name").asString().equals(name)) return w.path("id").asLong();
        throw new AssertionError(name);
    }

    private JsonNode simple(String name) throws Exception {
        return api.create(ROUTINES, routine(name, "SEQUENTIAL", workout(null, "T", "", plan(bench, 3, 8, 8))), owner);
    }

    private JsonNode list() throws Exception { return api.ok(get(ROUTINES), null, owner); }

    private long queries(Statistics stats) throws Exception {
        stats.clear();
        list();
        return stats.getPrepareStatementCount();
    }

    private long actives() {
        return db.queryForObject("select count(*) from health_workout_routine where user_id=? and active", Long.class, owner.id());
    }

    private static List<String> names(JsonNode routine) {
        List<String> names = new ArrayList<>();
        routine.path("workouts").forEach(w -> names.add(w.path("name").asString()));
        return names;
    }

    private static List<String> plans(JsonNode workout) {
        List<String> plans = new ArrayList<>();
        workout.path("exercises").forEach(e -> plans.add(plan(e.at("/exercise/id").asLong(), e.path("sets").asInt(), e.path("repsMin").asInt(), e.path("repsMax").asInt())));
        return plans;
    }

    private static String join(JsonNode numbers) {
        List<String> values = new ArrayList<>();
        numbers.forEach(n -> values.add(n.toString()));
        return String.join(",", values);
    }

    private static String routine(String name, String mode, String... workouts) {
        return "{\"name\":\"" + name + "\",\"mode\":\"" + mode + "\",\"workouts\":[" + String.join(",", workouts) + "]}";
    }

    private static String workout(Long id, String name, String days, String... exercises) {
        return "{\"id\":" + id + ",\"name\":\"" + name + "\",\"weekdays\":[" + days + "],\"exercises\":[" + Arrays.stream(exercises).collect(Collectors.joining(",")) + "]}";
    }

    private static String plan(long exercise, int sets, int min, int max) {
        return "{\"exercise\":{\"source\":\"CATALOG\",\"id\":" + exercise + "},\"sets\":" + sets + ",\"repsMin\":" + min + ",\"repsMax\":" + max + "}";
    }

    private static String custom(long exercise) { return plan(exercise, 3, 8, 8).replace("CATALOG", "CUSTOM"); }

    private static String path(JsonNode routine) { return ROUTINES + "/" + routine.path("id").asLong(); }

    private static MockHttpServletRequestBuilder edit(JsonNode routine) { return put(path(routine)).header("If-Match", match(routine.path("version").asLong())); }

    private static MockHttpServletRequestBuilder remove(JsonNode routine) { return delete(path(routine)).header("If-Match", match(routine.path("version").asLong())); }
}
