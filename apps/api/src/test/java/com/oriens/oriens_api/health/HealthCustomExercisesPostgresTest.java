package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.health.application.ExercisePhotoFiles;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.sql.Connection;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #323: the exercises an account creates and their private photos, over the HTTP API and the real disk. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-exercises-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-exercises-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class HealthCustomExercisesPostgresTest {
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1};
    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 2};
    private static final byte[] WEBP = {'R', 'I', 'F', 'F', 1, 0, 0, 0, 'W', 'E', 'B', 'P', 3};
    private static final String FULL = "{\"name\":\"  Remada no banco \",\"primaryMuscle\":\"BACK\",\"secondaryMuscles\":[\"BICEPS\",\"SHOULDERS\",\"BICEPS\"],"
        + "\"equipment\":\"MACHINE\",\"note\":\" Banco no 2º pino \",\"link\":\" https://example.com/remada?t=10 \"}";
    @TempDir static Path disk;

    @DynamicPropertySource
    static void uploads(DynamicPropertyRegistry properties) {
        properties.add("file.upload-exercise-dir", () -> disk.resolve("photos").toString());
    }

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ExercisePhotoFiles files;
    private Account owner;

    @BeforeEach
    void setup() throws Exception {
        today.setDay("2026-12-25");
        owner = api.account();
        for (Path file : photos()) Files.delete(file);
        db.update("delete from health_exercise_photo");
    }

    @Test
    void anExerciseIsCreatedReadEditedAndRemoved() throws Exception {
        JsonNode created = api.exercise(owner, FULL);
        assertThat(created.path("name").asString()).isEqualTo("Remada no banco");
        assertThat(created.path("secondaryMuscles")).extracting(JsonNode::asString).as("once each, in the order of the groups").containsExactly("SHOULDERS", "BICEPS");
        assertThat(created.path("note").asString()).isEqualTo("Banco no 2º pino");
        assertThat(created.path("link").asString()).isEqualTo("https://example.com/remada?t=10");
        assertThat(created.path("startPhoto").isNull() && created.path("endPhoto").isNull()).isTrue();
        assertThat(read(created)).isEqualTo(created);

        JsonNode edited = api.ok(put(path(created)).header("If-Match", match(0)), "{\"name\":\"Serrote\",\"primaryMuscle\":\"BICEPS\",\"equipment\":\"DUMBBELL\"}", owner);
        assertThat(edited.path("version").asLong()).isEqualTo(1);
        assertThat(edited.path("secondaryMuscles")).isEmpty();
        assertThat(edited.path("note").isNull() && edited.path("link").isNull()).isTrue();
        assertThat(api.ok(get(EXERCISES).param("q", "remada banco maquina"), null, owner).path("content")).extracting(e -> e.path("source").asString()).as("the search follows the edit").doesNotContain("CUSTOM");

        assertThat(api.send(delete(path(created)).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.refusal(get(path(created)), null, owner)).isEqualTo("404 NOT_FOUND");
    }

    @Test
    void aStaleOrMissingVersionIsRefused() throws Exception {
        JsonNode exercise = withPhoto(api.exercise(owner, FULL), "START", PNG);
        String path = path(exercise), photo = path + "/photos/START";
        for (var attempt : List.of(put(path), delete(path), delete(photo))) assertThat(api.refusal(attempt, FULL, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        for (var attempt : List.of(put(path), delete(path), delete(photo)))
            assertThat(api.refusal(attempt.header("If-Match", match(0)), FULL, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(upload(exercise, "END", null, "a.png", PNG), null, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(upload(exercise, "END", 0L, "a.png", PNG), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(read(exercise).path("version")).isEqualTo(exercise.path("version"));
        assertThat(photos()).as("a refused upload leaves no file").hasSize(1);
        assertThat(registered()).as("nor a record").hasSize(1);
    }

    @Test
    void repeatingTheRequestWithTheSameKeyCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString();
        JsonNode first = api.read(api.post(CUSTOM, key, FULL, owner));
        MockHttpServletResponse again = api.post(CUSTOM, key, FULL, owner);
        assertThat(again.getStatus()).isEqualTo(201);
        assertThat(api.read(again)).isEqualTo(first);
        assertThat(count()).isEqualTo(1);
        assertThat(api.post(CUSTOM, key, FULL.replace("BACK", "CORE"), owner).getStatus()).isEqualTo(409);
        assertThat(api.refusal(post(CUSTOM), FULL, owner)).isEqualTo("428 PRECONDITION_REQUIRED Idempotency-Key");
        assertThat(api.send(delete(path(first)).header("If-Match", match(0)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.post(CUSTOM, key, FULL, owner).getStatus()).as("already deleted").isEqualTo(410);
        assertThat(count()).isZero();
    }

    @Test
    void theSameKeyAtTheSameTimeCreatesOnlyOne() throws Exception {
        String key = UUID.randomUUID().toString();
        List<Integer> answers = together(6, i -> api.post(CUSTOM, key, FULL, owner).getStatus());
        assertThat(answers).containsOnly(201);
        assertThat(count()).isEqualTo(1);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{'name':'A','equipment':'OTHER'}                                                             | 400 INVALID_REQUEST primaryMuscle",
        "{'name':'A','primaryMuscle':null,'equipment':'OTHER'}                                        | 400 INVALID_REQUEST primaryMuscle",
        "{'name':'A','primaryMuscle':'NECK','equipment':'OTHER'}                                      | 400 INVALID_REQUEST",
        "{'name':'A','primaryMuscle':0,'equipment':'OTHER'}                                           | 400 INVALID_REQUEST",
        "{'name':'A','primaryMuscle':'CORE'}                                                          | 400 INVALID_REQUEST equipment",
        "{'name':'  ','primaryMuscle':'CORE','equipment':'OTHER'}                                     | 400 INVALID_REQUEST name",
        "{'primaryMuscle':'CORE','equipment':'OTHER'}                                                 | 400 INVALID_REQUEST name",
        "{'name':'a\\nb','primaryMuscle':'CORE','equipment':'OTHER'}                                  | 400 INVALID_REQUEST name",
        "{'name':'A','primaryMuscle':'CORE','equipment':'OTHER','note':'a\\u0000b'}                   | 400 INVALID_REQUEST note",
        "{'name':'A','primaryMuscle':'CORE','secondaryMuscles':['CORE'],'equipment':'OTHER'}          | 400 INVALID_REQUEST secondaryMuscles",
        "{'name':'A','primaryMuscle':'CORE','secondaryMuscles':[null],'equipment':'OTHER'}            | 400 INVALID_REQUEST secondaryMuscles[0]",
        "{'name':'A','primaryMuscle':'CORE','equipment':'OTHER','startPhoto':'x'}                     | 400 INVALID_REQUEST"
    })
    void anInvalidExerciseIsRefusedWithAProblem(String body, String refusal) throws Exception {
        var request = post(CUSTOM).header("Idempotency-Key", UUID.randomUUID().toString());
        MockHttpServletResponse response = api.send(request, body.replace('\'', '"'), owner);
        assertThat(response.getContentType()).isEqualTo("application/problem+json");
        assertThat(api.refusal(post(CUSTOM).header("Idempotency-Key", UUID.randomUUID().toString()), body.replace('\'', '"'), owner)).isEqualTo(refusal.strip());
        assertThat(count()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://example.com", "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "file:///etc/passwd", "ftp://example.com/a",
        "//example.com/a", "/health", "example.com", "https://", "https:example.com", "https://user:pass@example.com", "https://exa mple.com", "https:\\\\\\\\example.com"})
    void aLinkMustBeAPlainHttpsAddress(String link) throws Exception {
        String body = "{\"name\":\"A\",\"primaryMuscle\":\"CORE\",\"equipment\":\"OTHER\",\"link\":\"" + link + "\"}";
        assertThat(api.refusal(post(CUSTOM).header("Idempotency-Key", UUID.randomUUID().toString()), body, owner)).isEqualTo("400 INVALID_REQUEST link");
        JsonNode exercise = api.exercise(owner, FULL);
        assertThat(api.refusal(put(path(exercise)).header("If-Match", match(0)), body, owner)).as("in an edit too").isEqualTo("400 INVALID_REQUEST link");
        assertThat(read(exercise).path("link").asString()).isEqualTo("https://example.com/remada?t=10");
    }

    @Test
    void theLimitsOfTheTextsAreAccepted() throws Exception {
        String body = "{\"name\":\"%s\",\"primaryMuscle\":\"CORE\",\"equipment\":\"OTHER\",\"note\":\"%s\",\"link\":\"%s\"}", base = "https://example.com/";
        String longest = base + "a".repeat(2048 - base.length());
        api.exercise(owner, body.formatted("ç".repeat(80), "é\\n".repeat(249) + "é", longest));
        for (String wrong : List.of(body.formatted("a".repeat(81), "a", base), body.formatted("a", "a".repeat(501), base), body.formatted("a", "a", longest + "a")))
            assertThat(api.post(CUSTOM, UUID.randomUUID().toString(), wrong, owner).getStatus()).isEqualTo(400);
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void theDatabaseAlsoRefusesWhatTheApiRefuses() {
        String insert = "insert into health_custom_exercise(user_id,name,primary_muscle,secondary_muscles,equipment,link,start_photo_id,search_text,created_at) values(?,'A',";
        for (String wrong : List.of("null,'[]','OTHER',null,null", "'NECK','[]','OTHER',null,null", "'CORE','[\"CORE\"]','OTHER',null,null", "'CORE','[\"NECK\"]','OTHER',null,null",
                "'CORE','{}','OTHER',null,null", "'CORE','[]','TIRE',null,null", "'CORE','[]','OTHER','javascript:alert(1)',null", "'CORE','[]','OTHER',null,gen_random_uuid()"))
            assertThatThrownBy(() -> db.update(insert + wrong + ",'a',now())", owner.id())).as(wrong).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void anExerciseOfAnotherAccountAndItsPhotosAreNotFoundAndStayIntact() throws Exception {
        JsonNode theirs = withPhoto(api.exercise(owner, FULL), "START", PNG);
        Account other = api.account();
        String path = path(theirs), version = match(theirs.path("version").asLong());
        assertThat(api.refusal(get(path), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(path).header("If-Match", version), FULL, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path).header("If-Match", version), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(delete(path + "/photos/START").header("If-Match", version), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(upload(theirs, "START", theirs.path("version").asLong(), "a.png", PNG), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(get(CUSTOM + "/999999999"), null, other)).as("like an unknown id").isEqualTo("404 NOT_FOUND");

        String link = theirs.path("startPhoto").path("url").asString();
        assertThat(api.refusal(get("/api/v1" + link.replace("owner=" + owner.id(), "owner=" + other.id())), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(get("/api/v1" + link.replaceAll("\\?.*", "")), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(withoutLinks(read(theirs))).isEqualTo(withoutLinks(theirs));
        assertThat(photos()).hasSize(1);
    }

    @Test
    void anExerciseHasNoneOneOrTwoPhotosEachInItsPosition() throws Exception {
        JsonNode exercise = api.exercise(owner, FULL);
        JsonNode one = withPhoto(exercise, "END", JPG);
        assertThat(one.path("startPhoto").isNull()).isTrue();
        assertThat(one.path("endPhoto").path("contentType").asString()).isEqualTo("image/jpeg");
        assertThat(thumbnail()).as("the only photo").isEqualTo(photo(one, "endPhoto"));

        JsonNode two = withPhoto(one, "START", WEBP);
        assertThat(two.path("startPhoto").path("contentType").asString()).isEqualTo("image/webp");
        assertThat(content(two, "startPhoto").getContentAsByteArray()).isEqualTo(WEBP);
        assertThat(content(two, "endPhoto").getContentAsByteArray()).as("the end is still the end").isEqualTo(JPG);
        assertThat(thumbnail()).as("the start comes first").isEqualTo(photo(two, "startPhoto"));

        JsonNode edited = api.ok(put(path(two)).header("If-Match", match(2)), FULL.replace("BACK", "CORE"), owner);
        assertThat(photo(edited, "startPhoto") + photo(edited, "endPhoto")).as("an edit keeps the photos").isEqualTo(photo(two, "startPhoto") + photo(two, "endPhoto"));

        JsonNode removed = api.ok(delete(path(two) + "/photos/START").header("If-Match", match(3)), null, owner);
        assertThat(removed.path("startPhoto").isNull()).isTrue();
        assertThat(photo(removed, "endPhoto")).isEqualTo(photo(two, "endPhoto"));
        assertThat(photos()).extracting(file -> file.getFileName().toString()).containsExactly(photo(two, "endPhoto"));
        assertThat(api.refusal(delete(path(two) + "/photos/START").header("If-Match", match(4)), null, owner)).as("nothing to remove").isEqualTo("404 NOT_FOUND");
        assertThat(api.send(delete(path(two) + "/photos/MIDDLE").header("If-Match", match(4)), null, owner).getStatus()).isEqualTo(400);
    }

    @Test
    void aReplacedPhotoAndARemovedExerciseLeaveNoFile() throws Exception {
        JsonNode first = withPhoto(api.exercise(owner, FULL), "START", PNG);
        JsonNode second = withPhoto(first, "START", JPG);
        assertThat(photo(second, "startPhoto")).isNotEqualTo(photo(first, "startPhoto"));
        assertThat(photos()).extracting(file -> file.getFileName().toString()).containsExactly(photo(second, "startPhoto"));
        assertThat(content(first, "startPhoto").getStatus()).as("the old link").isEqualTo(404);

        JsonNode both = withPhoto(second, "END", PNG);
        assertThat(api.send(delete(path(both)).header("If-Match", match(3)), null, owner).getStatus()).isEqualTo(204);
        assertThat(photos()).isEmpty();
        assertThat(content(both, "endPhoto").getStatus()).isEqualTo(404);
    }

    @Test
    void anInvalidOrOversizedPhotoIsRefusedAndKeepsTheCurrentOne() throws Exception {
        JsonNode exercise = withPhoto(api.exercise(owner, FULL), "START", PNG);
        byte[] limit = Arrays.copyOf(PNG, 2 * 1024 * 1024);
        Object[][] attempts = {{"a.png", "<html></html>".getBytes()}, {"a.svg", "<svg/>".getBytes()}, {"a.gif", "GIF89a\u0001".getBytes()}, {"a.webp", PNG},
            {"a", PNG}, {"a.png", new byte[0]}, {"a.png", Arrays.copyOf(PNG, limit.length + 1)}};
        for (Object[] attempt : attempts)
            assertThat(api.refusal(upload(exercise, "START", 1L, (String) attempt[0], (byte[]) attempt[1]), null, owner)).as((String) attempt[0]).isEqualTo("422 DOMAIN_VIOLATION file");
        assertThat(api.send(multipart(HttpMethod.PUT, path(exercise) + "/photos/START").header("If-Match", match(1)), null, owner).getStatus()).as("no file").isEqualTo(400);
        assertThat(photo(read(exercise), "startPhoto")).isEqualTo(photo(exercise, "startPhoto"));
        assertThat(photos()).hasSize(1);
        assertThat(api.send(upload(exercise, "START", 1L, "a.png", limit), null, owner).getStatus()).as("exactly 2 MB").isEqualTo(200);
    }

    @Test
    void aPhotoOpensOnlyByItsLinkAndUntilItExpires() throws Exception {
        JsonNode exercise = withPhoto(api.exercise(owner, FULL), "START", PNG);
        String url = "/api/v1" + exercise.path("startPhoto").path("url").asString();
        assertThat(exercise.path("startPhoto").path("expiresAt").asString()).isEqualTo("2026-12-25T15:05:00Z");
        MockHttpServletResponse opened = mvc.perform(get(url)).andReturn().getResponse();
        assertThat(opened.getStatus()).as("without a session").isEqualTo(200);
        assertThat(opened.getContentType()).isEqualTo("image/png");
        assertThat(opened.getHeader("Cache-Control")).isEqualTo("no-store");
        assertThat(opened.getHeader("Content-Security-Policy")).startsWith("default-src 'none'; sandbox;");
        assertThat(opened.getHeader("Referrer-Policy")).isEqualTo("no-referrer");
        assertThat(opened.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");

        String expires = url.replaceAll(".*expires=(\\d+).*", "$1");
        for (String wrong : List.of(url.replaceAll("\\?.*", ""), url.replace("expires=" + expires, "expires=" + (Long.parseLong(expires) + 60)),
                url.replaceAll("content/[0-9a-f-]{36}", "content/" + UUID.randomUUID()), url.replaceAll("signature=.{4}", "signature=AAAA"), url.replaceAll("signature=.*", "signature=x")))
            assertThat(mvc.perform(get(wrong)).andReturn().getResponse().getStatus()).as(wrong).isEqualTo(404);
        today.set("2026-12-25T15:05:00Z");
        assertThat(mvc.perform(get(url)).andReturn().getResponse().getStatus()).as("expired").isEqualTo(404);
    }

    /** One of them wins; the file of each loser goes with its refusal. */
    @Test
    void photosSentAtTheSameTimeLeaveOneFile() throws Exception {
        JsonNode exercise = api.exercise(owner, FULL);
        List<Integer> answers = together(6, i -> api.send(upload(exercise, i % 2 == 0 ? "START" : "END", 0L, "a.png", PNG), null, owner).getStatus());
        assertThat(answers).filteredOn(status -> status == 200).hasSize(1);
        assertThat(answers).filteredOn(status -> status == 409).hasSize(5);
        assertThat(photos()).hasSize(1);
        assertThat(read(exercise).path("version").asLong()).isEqualTo(1);
    }

    @Test
    void anUploadThatIsUndoneKeepsTheOldPhotoAndItsFileGoesInTheCleanup() throws Exception {
        JsonNode exercise = withPhoto(api.exercise(owner, FULL), "START", PNG);
        db.execute("alter table health_custom_exercise add constraint probe check (start_photo_type <> 'image/webp')");
        try {
            assertThat(api.send(upload(exercise, "START", 1L, "a.webp", WEBP), null, owner).getStatus()).isEqualTo(409);
        } finally {
            db.execute("alter table health_custom_exercise drop constraint probe");
        }
        assertThat(content(exercise, "startPhoto").getContentAsByteArray()).isEqualTo(PNG);
        assertThat(photos()).hasSize(2);
        cleanupAfter(Duration.ofMinutes(11));
        assertThat(names(photos())).containsExactly(photo(exercise, "startPhoto"));
        assertThat(registered()).containsExactly(photo(exercise, "startPhoto"));
    }

    /** The API stopped after the photo was on record: with or without its file, nothing is left. */
    @Test
    void anInterruptedUploadIsRemovedOnlyOnceItCannotBeInProgress() throws Exception {
        Files.createDirectories(disk.resolve("photos"));
        Path written = file(register()), neverWritten = disk.resolve("photos").resolve(register());
        cleanupAfter(Duration.ofMinutes(9));
        assertThat(written).exists();
        assertThat(registered()).hasSize(2);
        cleanupAfter(Duration.ofMinutes(11));
        assertThat(List.of(written, neverWritten)).noneMatch(Files::exists);
        assertThat(registered()).isEmpty();
    }

    @Test
    void theCleanupKeepsThePhotosInUseAndForgetsTheReplacedAndRemovedOnes() throws Exception {
        JsonNode first = withPhoto(api.exercise(owner, FULL), "START", PNG);
        JsonNode both = withPhoto(withPhoto(first, "START", JPG), "END", PNG);
        JsonNode removed = withPhoto(api.exercise(owner, FULL), "END", PNG);
        assertThat(api.send(delete(path(removed)).header("If-Match", match(1)), null, owner).getStatus()).isEqualTo(204);
        assertThat(registered()).hasSize(4);
        cleanupAfter(Duration.ofDays(30));
        String[] used = {photo(both, "startPhoto"), photo(both, "endPhoto")};
        assertThat(registered()).containsExactlyInAnyOrder(used);
        assertThat(names(photos())).containsExactlyInAnyOrder(used);
    }

    /** The disk may hold photos that this database never heard of, as when the API starts on an old backup. */
    @Test
    void theCleanupNeverRemovesAFileTheDatabaseDoesNotKnow() throws Exception {
        withPhoto(api.exercise(owner, FULL), "START", PNG);
        Path unknown = age(file(UUID.randomUUID().toString()), Duration.ofDays(30));
        cleanupAfter(Duration.ofDays(30));
        assertThat(unknown).exists();
    }

    @Test
    void anEmptyDatabaseRemovesNoPhoto() throws Exception {
        withPhoto(withPhoto(api.exercise(owner, FULL), "START", PNG), "END", JPG);
        for (Path file : photos()) age(file, Duration.ofDays(30));
        db.execute("truncate health_custom_exercise, health_exercise_photo cascade");
        cleanupAfter(Duration.ofDays(30));
        assertThat(photos()).hasSize(2);
    }

    @Test
    void aFileThatCannotBeRemovedIsTriedAgainWithoutHoldingTheOthers() throws Exception {
        Files.createDirectories(disk.resolve("photos"));
        String stuck = register();
        // A directory with something inside cannot be deleted as a file.
        Path inside = Files.createDirectories(disk.resolve("photos").resolve(stuck)).resolve("inside");
        Files.createFile(inside);
        Path other = file(register());
        assertThatThrownBy(() -> cleanupAfter(Duration.ofMinutes(11))).isInstanceOf(IllegalStateException.class).hasMessageStartingWith("1 ");
        assertThat(other).doesNotExist();
        assertThat(registered()).containsExactly(stuck);
        Files.delete(inside);
        files.cleanup();
        assertThat(photos()).isEmpty();
        assertThat(registered()).isEmpty();
    }

    /** Forgetting a photo because its volume was away would leave the file there for good. */
    @Test
    void withoutTheDirectoryNoPhotoIsForgotten() throws Exception {
        Files.createDirectories(disk.resolve("photos"));
        Path photo = file(register()), away = disk.resolve("away");
        Files.move(disk.resolve("photos"), away);
        try {
            assertThatThrownBy(() -> cleanupAfter(Duration.ofMinutes(11))).isInstanceOf(IllegalStateException.class);
        } finally {
            Files.move(away, disk.resolve("photos"));
        }
        assertThat(registered()).hasSize(1);
        files.cleanup();
        assertThat(photo).doesNotExist();
    }

    /** Were the record to ask for a second connection, simultaneous uploads could take them all and wait forever. */
    @Test
    void anUploadNeedsOnlyOneConnection() throws Exception {
        JsonNode exercise = api.exercise(owner, FULL);
        int spare = db.getDataSource().unwrap(HikariDataSource.class).getMaximumPoolSize() - 1;
        List<Connection> busy = new ArrayList<>();
        try {
            for (int i = 0; i < spare; i++) busy.add(db.getDataSource().getConnection());
            var upload = new FutureTask<>(() -> withPhoto(exercise, "START", PNG));
            Thread.ofVirtual().start(upload);
            assertThat(upload.get(10, TimeUnit.SECONDS).path("version").asLong()).isEqualTo(1);
        } finally {
            for (Connection connection : busy) connection.close();
        }
    }

    @Test
    void whatThePersonWritesNeverReachesTheLog(CapturedOutput output) throws Exception {
        String secret = "pessoal-" + UUID.randomUUID();
        String body = "{\"name\":\"" + secret + "\",\"primaryMuscle\":\"CORE\",\"equipment\":\"OTHER\",\"note\":\"" + secret + "\",\"link\":\"https://example.com/" + secret + "\"}";
        JsonNode exercise = withPhoto(api.exercise(owner, body), "START", PNG);
        api.send(put(path(exercise)).header("If-Match", match(1)), body.replace("https", "http"), owner);
        api.send(put(path(exercise)).header("If-Match", match(1)), body.substring(1), owner);
        api.send(upload(exercise, "START", 1L, secret + ".gif", PNG), null, owner);
        api.ok(get(EXERCISES).param("q", secret), null, owner);
        content(exercise, "startPhoto");
        assertThatThrownBy(() -> db.update("update health_custom_exercise set equipment='TIRE' where id=?", exercise.path("id").asLong()))
            .as("a row the database refuses").isInstanceOf(DataIntegrityViolationException.class)
            .satisfies(refused -> assertThat(NestedExceptionUtils.getMostSpecificCause(refused).getMessage()).contains("health_custom_exercise").doesNotContain(secret));
        String signature = exercise.path("startPhoto").path("url").asString().replaceAll(".*signature=", "");
        assertThat(output.getAll()).doesNotContain(secret, signature);
    }

    private interface Call<T> { T run(int index) throws Exception; }

    private static <T> List<T> together(int callers, Call<T> call) throws Exception {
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

    private AbstractMockHttpServletRequestBuilder<?> upload(JsonNode exercise, String position, Long version, String name, byte[] content) {
        var request = multipart(HttpMethod.PUT, path(exercise) + "/photos/" + position).file(new MockMultipartFile("file", name, "image/png", content));
        return version == null ? request : request.header("If-Match", match(version));
    }

    private JsonNode withPhoto(JsonNode exercise, String position, byte[] content) throws Exception {
        String name = content == PNG ? "a.png" : content == JPG ? "a.jpg" : "a.webp";
        return api.ok(upload(exercise, position, exercise.path("version").asLong(), name, content), null, owner);
    }

    private JsonNode read(JsonNode exercise) throws Exception { return api.ok(get(path(exercise)), null, owner); }

    private static String path(JsonNode exercise) { return CUSTOM + "/" + exercise.path("id").asLong(); }

    private static String photo(JsonNode exercise, String field) { return photoId(exercise.path(field).path("url").asString()); }

    private static String photoId(String url) { return url.replaceAll(".*content/([0-9a-f-]{36}).*", "$1"); }

    private String thumbnail() throws Exception {
        JsonNode row = api.ok(get(EXERCISES).param("q", "remada no banco").param("size", "100"), null, owner).path("content").valueStream()
            .filter(e -> e.path("source").asString().equals("CUSTOM")).findFirst().orElseThrow();
        return photoId(row.path("thumbnailUrl").asString());
    }

    private MockHttpServletResponse content(JsonNode exercise, String field) throws Exception {
        return mvc.perform(get("/api/v1" + exercise.path(field).path("url").asString())).andReturn().getResponse();
    }

    private static String withoutLinks(JsonNode exercise) { return exercise.toString().replaceAll("expires=\\d+&signature=[^\"]+", ""); }

    private static List<Path> photos() throws Exception {
        if (!Files.isDirectory(disk.resolve("photos"))) return List.of();
        try (var files = Files.list(disk.resolve("photos"))) { return files.toList(); }
    }

    private List<String> registered() { return db.queryForList("select cast(id as text) from health_exercise_photo", String.class); }

    private String register() {
        String id = UUID.randomUUID().toString();
        db.update("insert into health_exercise_photo(id,created_at) values(cast(? as uuid),?)", id, Timestamp.from(today.instant()));
        return id;
    }

    private void cleanupAfter(Duration time) {
        today.set(Instant.parse("2026-12-25T15:00:00Z").plus(time).toString());
        files.cleanup();
    }

    private static List<String> names(List<Path> files) { return files.stream().map(file -> file.getFileName().toString()).toList(); }

    private static Path file(String name) throws Exception { return Files.write(disk.resolve("photos").resolve(name), PNG); }

    private Path age(Path file, Duration age) throws Exception { return Files.setLastModifiedTime(file, FileTime.from(today.instant().minus(age))); }

    private long count() { return db.queryForObject("select count(*) from health_custom_exercise where user_id=?", Long.class, owner.id()); }
}
