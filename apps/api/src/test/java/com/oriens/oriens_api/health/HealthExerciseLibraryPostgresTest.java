package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.application.ExerciseCatalogLoad;
import com.oriens.oriens_api.health.application.ExerciseCatalogLoad.Item;
import com.oriens.oriens_api.health.domain.Equipment;
import com.oriens.oriens_api.health.domain.MuscleGroup;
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
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;

import java.util.*;
import java.util.stream.StreamSupport;

import static com.oriens.oriens_api.health.HealthApi.EXERCISES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** Task #323: the shared catalogue and the search over it and the account's own exercises, over the HTTP API. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-library-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-library-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@PostgresTest
class HealthExerciseLibraryPostgresTest {
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired EntityManagerFactory emf;
    @Autowired ExerciseCatalogLoad load;
    @Autowired @Qualifier("openExercisesCatalog") ApplicationRunner startup;
    private Account owner;

    @BeforeEach
    void setup() { owner = api.account(); }

    @Test
    void startingAgainNeitherDuplicatesNorChangesTheCatalogue() throws Exception {
        String before = catalogue();
        assertThat(db.queryForObject("select count(*) from health_exercise_catalog", Long.class)).isEqualTo(165);
        startup.run(null);
        startup.run(null);
        assertThat(catalogue()).isEqualTo(before);
    }

    @Test
    void aLoadRepairsWhatChangedAndKeepsTheIds() throws Exception {
        String before = catalogue();
        long id = idOf("lat-pulldown");
        db.update("update health_exercise_catalog set name='Outro', steps='[]', secondary_muscles='[]' where id=?", id);
        db.update("delete from health_exercise_catalog where source_id='plank'");
        startup.run(null);
        assertThat(idOf("lat-pulldown")).isEqualTo(id);
        assertThat(db.queryForObject("select count(*) from health_exercise_catalog", Long.class)).isEqualTo(165);
        assertThat(catalogue().replaceAll("\"id\": ?\\d+", "")).isEqualTo(before.replaceAll("\"id\": ?\\d+", ""));
    }

    @Test
    void onlyTheRowsThatChangedAreWrittenAndABrokenLoadChangesNothing() {
        Item item = new Item("test-only", "Teste", List.of(), MuscleGroup.CHEST, List.of(MuscleGroup.TRICEPS), Equipment.OTHER, List.of("A."), List.of());
        try {
            assertThat(load.load(List.of(item))).isEqualTo(1);
            assertThat(load.load(List.of(item))).isZero();
            Item renamed = new Item("test-only", "Novo", List.of(), item.primaryMuscle(), item.secondaryMuscles(), item.equipment(), item.steps(), item.tips());
            Item broken = new Item("test-only-2", "x".repeat(81), List.of(), item.primaryMuscle(), List.of(), item.equipment(), item.steps(), item.tips());
            assertThatThrownBy(() -> load.load(List.of(renamed, broken))).isInstanceOf(DataIntegrityViolationException.class);
            assertThat(db.queryForObject("select name from health_exercise_catalog where source_id='test-only'", String.class)).isEqualTo("Teste");
        } finally {
            db.update("delete from health_exercise_catalog where source_id like 'test-only%'");
        }
    }

    @Test
    void anExerciseShowsItsMovementTheStepsAndTheCredit() throws Exception {
        JsonNode row = list("q", "supino reto com barra").path("content").get(0);
        assertThat(row.path("source").asString()).isEqualTo("CATALOG");
        assertThat(row.path("thumbnailUrl").asString()).isEqualTo("/health/exercise-media/barbell-bench-press-poster.webp");
        JsonNode exercise = api.ok(get(EXERCISES + "/catalog/" + row.path("id").asLong()), null, owner);
        assertThat(exercise.path("name").asString()).isEqualTo("Supino reto com barra");
        assertThat(exercise.path("primaryMuscle").asString()).isEqualTo("CHEST");
        assertThat(exercise.path("secondaryMuscles")).extracting(JsonNode::asString).containsExactly("SHOULDERS", "TRICEPS");
        assertThat(exercise.path("steps")).hasSize(4);
        assertThat(exercise.path("tips")).hasSize(2);
        JsonNode credit = exercise.path("attribution");
        assertThat(credit.path("title").asString()).isEqualTo("Open Exercises Dataset");
        assertThat(credit.path("author").asString()).isEqualTo("Laurent Wu");
        assertThat(credit.path("url").asString()).isEqualTo("https://github.com/laurentwu/open-exercises-dataset");
        assertThat(credit.path("license").asString()).isEqualTo("CC BY 4.0");
        assertThat(credit.path("licenseUrl").asString()).isEqualTo("https://creativecommons.org/licenses/by/4.0/");
        assertThat(credit.path("changes").asString()).contains("traduzidos", "reduzidas");
        assertThat(api.refusal(get(EXERCISES + "/catalog/999999999"), null, owner)).isEqualTo("404 NOT_FOUND");
    }

    @Test
    void theMediaIsServedByTheApiToWhoHasASession() throws Exception {
        JsonNode exercise = api.ok(get(EXERCISES + "/catalog/" + idOf("plank")), null, owner);
        for (String url : List.of(exercise.path("animationUrl").asString(), exercise.path("posterUrl").asString())) {
            var media = api.send(get("/api/v1" + url), null, owner);
            assertThat(media.getStatus()).as(url).isEqualTo(200);
            assertThat(media.getContentType()).isEqualTo("image/webp");
            assertThat(media.getHeader("Cache-Control")).isEqualTo("max-age=2592000, private");
            assertThat(media.getContentAsByteArray()).startsWith('R', 'I', 'F', 'F');
            assertThat(mvc.perform(get("/api/v1" + url)).andReturn().getResponse().getStatus()).as("without a session").isEqualTo(401);
        }
        for (String path : List.of("none.webp", "../exercises.json", "%2e%2e/exercises.json", ""))
            assertThat(api.send(get(java.net.URI.create("/api/v1/health/exercise-media/" + path)), null, owner).getStatus()).as(path).isIn(400, 401, 404);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "TRICEPS polia corda      | Tríceps francês na polia com corda,Tríceps na polia com corda",
        "flexao diamante          | Flexão diamante",
        "serrote                  | Remada unilateral com halter,Remada unilateral com kettlebell",
        "bench press smith        | Supino inclinado no Smith,Supino reto no Smith",
        "kettlebell quadriceps    | Agachamento goblet com kettlebell",
        "100%                     | ''",
        "_                        | ''"
    })
    void everyWordMustMatchInAnyCaseAndWithoutAccents(String query, String names) throws Exception {
        assertThat(names(list("q", query, "size", "100"))).containsExactlyElementsOf(names.isEmpty() ? List.of() : List.of(names.split(",")));
    }

    @Test
    void aMuscleSeparatesFocusFromSupport() throws Exception {
        JsonNode all = list("muscle", "TRICEPS", "size", "100"), focus = list("muscle", "TRICEPS", "role", "PRIMARY", "size", "100"),
            support = list("muscle", "TRICEPS", "role", "SECONDARY", "size", "100");
        assertThat(focus.path("content")).isNotEmpty().allMatch(e -> e.path("primaryMuscle").asString().equals("TRICEPS"));
        assertThat(support.path("content")).isNotEmpty().allMatch(e -> !e.path("primaryMuscle").asString().equals("TRICEPS")
            && StreamSupport.stream(e.path("secondaryMuscles").spliterator(), false).anyMatch(m -> m.asString().equals("TRICEPS")));
        List<String> expected = new ArrayList<>(names(focus));
        expected.addAll(names(support));
        assertThat(names(all)).as("focus first").isEqualTo(expected);

        JsonNode cable = list("muscle", "TRICEPS", "role", "PRIMARY", "equipment", "CABLE");
        assertThat(names(cable)).containsExactly("Tríceps francês na polia com corda", "Tríceps na polia com barra", "Tríceps na polia com corda");
        assertThat(list("equipment", "KETTLEBELL").path("totalElements").asInt()).isEqualTo(4);
    }

    @Test
    void theAccountsOwnExercisesComeInTheSameListAndNeverAnotherAccounts() throws Exception {
        Account other = api.account();
        String name = "Zunido " + UUID.randomUUID();
        api.exercise(owner, "{\"name\":\"" + name + "\",\"primaryMuscle\":\"CHEST\",\"secondaryMuscles\":[\"CORE\"],\"equipment\":\"BAND\"}");
        assertThat(names(list("q", name.toUpperCase(Locale.ROOT)))).containsExactly(name);
        assertThat(names(list("q", name, "muscle", "CORE", "role", "SECONDARY", "equipment", "BAND"))).containsExactly(name);
        JsonNode mine = list("q", name).path("content").get(0);
        assertThat(mine.path("source").asString()).isEqualTo("CUSTOM");
        assertThat(mine.path("thumbnailUrl").isNull()).isTrue();

        assertThat(list("size", "1").path("totalElements").asInt()).isEqualTo(166);
        JsonNode theirs = api.ok(get(EXERCISES).param("size", "100").param("page", "1"), null, other);
        assertThat(theirs.path("totalElements").asInt()).as("only the catalogue").isEqualTo(165);
        assertThat(api.ok(get(EXERCISES).param("q", name), null, other).path("content")).isEmpty();
    }

    @Test
    void thePagesFollowTheNamesWithoutGapsOrRepetition() throws Exception {
        api.exercise(owner, "Ágil", "CORE", "OTHER");
        List<String> names = new ArrayList<>();
        for (int page = 0; page < 4; page++) names.addAll(names(list("page", "" + page, "size", "50")));
        assertThat(names).hasSize(166).doesNotHaveDuplicates().contains("Ágil");
        assertThat(names.indexOf("Ágil")).as("accents do not change the order")
            .isBetween(names.indexOf("Agachamento sem carga"), names.indexOf("Balanço com kettlebell"));
        assertThat(list("page", "9").path("content")).isEmpty();
        assertThat(list("page", "9").path("totalElements").asInt()).isEqualTo(166);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "size=0 | page", "size=101 | page", "page=-1 | page", "page=99999999&size=100 | page", "role=PRIMARY | muscle", "muscle=NECK | ''", "equipment=TIRE | ''"
    })
    void anInvalidFilterIsRefused(String query, String field) throws Exception {
        assertThat(api.refusal(get(EXERCISES + "?" + query), null, owner)).isEqualTo(("400 INVALID_REQUEST " + field).strip());
    }

    @Test
    void aSearchHasALimitAndAcceptsAnyCharacter() throws Exception {
        assertThat(api.refusal(get(EXERCISES).param("q", "a".repeat(101)), null, owner)).isEqualTo("400 INVALID_REQUEST q");
        assertThat(list("q", "prancha\u0000lateral").path("content")).hasSize(1);
        assertThat(list("q", "\\' or 1=1 --").path("content")).isEmpty();
    }

    @Test
    void thePageReadsInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        for (int i = 0; i < 12; i++) api.exercise(owner, "Aaa " + i, "CHEST", "BARBELL");
        long few = queries(stats, "13"), many = queries(stats, "100");
        assertThat(many).as("the account, the page, its total and one read per source").isEqualTo(few).isEqualTo(5);
    }

    private long queries(Statistics stats, String size) throws Exception {
        stats.clear();
        assertThat(list("size", size).path("content")).hasSize(Integer.parseInt(size));
        return stats.getPrepareStatementCount();
    }

    private JsonNode list(String... params) throws Exception {
        var request = get(EXERCISES);
        for (int i = 0; i < params.length; i += 2) request.param(params[i], params[i + 1]);
        return api.ok(request, null, owner);
    }

    private static List<String> names(JsonNode page) {
        return StreamSupport.stream(page.path("content").spliterator(), false).map(e -> e.path("name").asString()).toList();
    }

    private long idOf(String sourceId) {
        return db.queryForObject("select id from health_exercise_catalog where source_id=?", Long.class, sourceId);
    }

    private String catalogue() {
        return db.queryForObject("select string_agg(cast(to_jsonb(c) as text), chr(10) order by source_id) from health_exercise_catalog c", String.class);
    }
}
