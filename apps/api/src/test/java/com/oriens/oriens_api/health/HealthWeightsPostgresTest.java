package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.health.application.WeightLogs;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #322: one weighing per day, with a trend that always matches the weighings, over the HTTP API. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "file.upload-dir=${java.io.tmpdir}/oriens-weights-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-weights-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class HealthWeightsPostgresTest {
    private static final String PREVIEW = WEIGHTS + "/preview";

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    @Autowired WeightLogs weightLogs;
    @Autowired TransactionTemplate tx;
    @Autowired EntityManagerFactory emf;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay("2026-12-25");
        owner = api.account();
    }

    @Test
    void theTrendFollowsTheExampleOfTheSpec() throws Exception {
        today.setDay("2026-12-24");
        JsonNode first = api.weigh(owner, "80");
        assertThat(first.path("trendKg").asDouble()).isEqualTo(80);
        today.setDay("2026-12-25");
        JsonNode second = api.created("{\"weightKg\":80.8,\"note\":\"  Jantar salgado  \"}", owner);
        assertThat(second.path("trendKg").asDouble()).isEqualTo(80.08);
        assertThat(second.path("weighedOn").asString()).isEqualTo("2026-12-25");
        assertThat(second.path("note").asString()).isEqualTo("Jantar salgado");
        assertThat(api.weights(owner).path("weights")).extracting(w -> w.path("trendKg").asDouble()).as("latest first").containsExactly(80.08, 80.0);
    }

    @Test
    void weighingAgainOnTheSameDayCorrectsItWithoutCountingTheDayTwice() throws Exception {
        api.weigh(owner, "80", "2026-12-24");
        JsonNode first = api.created("{\"weightKg\":82,\"note\":\"Pós-treino\"}", owner);
        JsonNode again = api.weigh(owner, "80.8");
        assertThat(again.path("id")).isEqualTo(first.path("id"));
        assertThat(again.path("version").asLong()).isEqualTo(first.path("version").asLong() + 1);
        assertThat(again.path("trendKg").asDouble()).as("from the day before").isEqualTo(80.08);
        assertThat(again.path("note").asString()).as("kept, as none came").isEqualTo("Pós-treino");
        assertThat(api.created("{\"weightKg\":80.8,\"note\":\"Em jejum\"}", owner).path("note").asString()).isEqualTo("Em jejum");
        assertThat(api.weights(owner).path("weights")).hasSize(2);
    }

    /** Task #327: the effect on the trend, before saving. Weighing again today starts from the day before, not from today. */
    @Test
    void thePreviewIsTheTrendThatSavingGivesAndWritesNothing() throws Exception {
        JsonNode first = api.ok(post(PREVIEW), "{\"weightKg\":80}", owner);
        assertThat(first.path("trendKg").asDouble()).isEqualTo(80);
        assertThat(first.path("previous").isNull()).isTrue();
        assertThat(count(owner)).isZero();

        api.weigh(owner, "80", "2026-12-24");
        api.weigh(owner, "82");
        JsonNode before = api.weights(owner);
        Account other = api.account();
        api.weigh(other, "60", "2026-12-24");
        JsonNode preview = api.ok(post(PREVIEW), "{\"weightKg\":80.8}", owner);
        assertThat(preview.path("weighedOn").asString()).isEqualTo("2026-12-25");
        assertThat(preview.path("previous")).as("the day before, of this account").isEqualTo(before.path("weights").get(1));
        assertThat(api.weights(owner)).as("nothing changed").isEqualTo(before);
        assertThat(preview.path("trendKg").asDouble()).isEqualTo(80.08).isEqualTo(api.weigh(owner, "80.8").path("trendKg").asDouble());

        JsonNode past = api.ok(post(PREVIEW), "{\"weightKg\":79,\"weighedOn\":\"2026-12-23\"}", owner);
        assertThat(past.path("previous").isNull()).isTrue();
        assertThat(past.path("trendKg").asDouble()).isEqualTo(79);
        assertThat(count(owner)).isEqualTo(2);
    }

    /** 80, then 81 (d = 3) and 82 (d = 1). Each change of an old weighing moves every later trend. */
    @Test
    void changingAnOldWeighingRecalculatesEveryLaterTrend() throws Exception {
        JsonNode oldest = api.weigh(owner, "80", "2026-12-21");
        JsonNode middle = api.weigh(owner, "81", "2026-12-24");
        api.weigh(owner, "82", "2026-12-25");
        assertThat(trends()).containsExactly(80.44, 80.27, 80.0);

        api.ok(edit(middle), "{\"weightKg\":79}", owner);
        assertThat(trends()).containsExactly(79.96, 79.73, 80.0);
        api.weigh(owner, "83", "2026-12-22");
        assertThat(trends()).as("a day logged late enters in its place").containsExactly(80.25, 80.05, 80.3, 80.0);
        assertThat(api.send(remove(oldest), null, owner).getStatus()).isEqualTo(204);
        assertThat(trends()).as("the next one becomes the first").containsExactly(82.22, 82.24, 83.0);
        assertThat(api.weights(owner).path("latest").path("trendKg").asDouble()).isEqualTo(82.22);
    }

    @Test
    void anEditReplacesTheWeightAndTheNoteByVersion() throws Exception {
        JsonNode weight = api.created("{\"weightKg\":80,\"note\":\"Em jejum\"}", owner);
        String path = WEIGHTS + "/" + weight.path("id").asLong();
        assertThat(api.refusal(put(path), "{\"weightKg\":81}", owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        JsonNode edited = api.ok(edit(weight), "{\"weightKg\":81.25}", owner);
        assertThat(edited.path("weightKg").asDouble()).isEqualTo(81.25);
        assertThat(edited.path("note").isNull()).isTrue();
        assertThat(edited.path("version").asLong()).isEqualTo(1);

        assertThat(api.refusal(edit(weight), "{\"weightKg\":70}", owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(delete(path), null, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(remove(weight), null, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(edit(edited), "{\"weightKg\":81,\"weighedOn\":\"2026-12-20\"}", owner)).as("the day does not change").isEqualTo("400 INVALID_REQUEST");
        api.weigh(owner, "82");
        assertThat(api.refusal(edit(edited), "{\"weightKg\":70}", owner)).as("weighing again is also a new version").isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.weights(owner).path("latest").path("weightKg").asDouble()).isEqualTo(82);
        assertThat(api.send(delete(path).header("If-Match", match(2)), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.refusal(delete(path).header("If-Match", match(2)), null, owner)).isEqualTo("404 NOT_FOUND");
    }

    @Test
    void repeatingTheRequestWithTheSameKeyDoesNotWeighTwice() throws Exception {
        String key = UUID.randomUUID().toString(), body = "{\"weightKg\":80}";
        JsonNode first = api.read(api.post(key, body, owner));
        api.weigh(owner, "81");
        MockHttpServletResponse again = api.post(key, body, owner);
        assertThat(again.getStatus()).isEqualTo(201);
        assertThat(api.read(again).path("id")).as("the same answer").isEqualTo(first.path("id"));
        assertThat(api.read(again).path("weightKg").asDouble()).isEqualTo(80);
        assertThat(api.weights(owner).path("latest").path("weightKg").asDouble()).as("a late retry does not undo the correction").isEqualTo(81);
        assertThat(count(owner)).isEqualTo(1);

        assertThat(api.post(key, "{\"weightKg\":82}", owner).getStatus()).isEqualTo(409);
        assertThat(api.send(post(WEIGHTS), body, owner).getStatus()).as("the key is required").isEqualTo(428);
        JsonNode latest = api.weights(owner).path("latest");
        assertThat(api.send(remove(latest), null, owner).getStatus()).isEqualTo(204);
        assertThat(api.post(key, body, owner).getStatus()).as("already deleted").isEqualTo(410);
        assertThat(count(owner)).isZero();
    }

    /** The second one waits for the first, sees its row and corrects it: the last value stays, on the same id. */
    @Test
    void aWeighingWaitsForAnotherOfTheSameDayAndTheLastValueStays() throws Exception {
        api.weigh(owner, "80", "2026-12-24");
        CompletableFuture<JsonNode> second = tx.execute(status -> {
            weightLogs.log(owner.id(), new BigDecimal("83"), null, null);
            var running = CompletableFuture.supplyAsync(() -> unchecked(() -> api.weigh(owner, "80.8")));
            assertThatThrownBy(() -> running.get(1, TimeUnit.SECONDS)).isInstanceOf(TimeoutException.class);
            return running;
        });
        assertThat(second.get(20, TimeUnit.SECONDS).path("trendKg").asDouble()).isEqualTo(80.08);
        assertThat(count(owner)).isEqualTo(2);
        assertThat(api.weights(owner).path("latest").path("weightKg").asDouble()).isEqualTo(80.8);
    }

    @Test
    void manyWeighingsAtTheSameTimeLeaveOneRowPerDay() throws Exception {
        api.weigh(owner, "80", "2026-12-24");
        int writers = 8;
        CyclicBarrier start = new CyclicBarrier(writers);
        List<Future<JsonNode>> answers = new ArrayList<>();
        try (var threads = Executors.newFixedThreadPool(writers)) {
            for (int i = 0; i < writers; i++) {
                String kg = "8" + i + ".5";
                answers.add(threads.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return api.weigh(owner, kg);
                }));
            }
        }
        Map<Long, Double> byVersion = new TreeMap<>();
        Set<Long> ids = new HashSet<>();
        for (var answer : answers) {
            ids.add(answer.get().path("id").asLong());
            byVersion.put(answer.get().path("version").asLong(), answer.get().path("weightKg").asDouble());
        }
        assertThat(ids).as("every answer is the same weighing").hasSize(1);
        assertThat(byVersion).as("each one is a version").hasSize(writers);
        assertThat(count(owner)).isEqualTo(2);
        JsonNode latest = api.weights(owner).path("latest");
        assertThat(latest.path("weightKg").asDouble()).as("the last one stays").isEqualTo(byVersion.get((long) writers - 1));
        assertThat(latest.path("trendKg").asDouble()).isEqualTo(Math.round((80 + 0.1 * (latest.path("weightKg").asDouble() - 80)) * 100) / 100.0);
    }

    @Test
    void theDatabaseRefusesASecondWeighingOfTheDay() throws Exception {
        api.weigh(owner, "80");
        assertThatThrownBy(() -> db.update("insert into health_weight_log(user_id,weighed_on,weight_kg,created_at) values(?,'2026-12-25',81,now())", owner.id()))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_health_weight_log_day");
    }

    @Test
    void theWeeklyPaceNeedsTwoWeighingsInTheLastSevenDays() throws Exception {
        assertThat(pace()).isEqualTo("INSUFFICIENT_DATA null");
        assertThat(api.weights(owner).path("latest").isNull()).isTrue();
        api.weigh(owner, "80", "2026-12-18");
        assertThat(pace()).isEqualTo("INSUFFICIENT_DATA null");
        api.weigh(owner, "79", "2026-12-25");
        // 1 - 0,9^7 = 0,5217 of 1 kg.
        assertThat(pace()).isEqualTo("AVAILABLE -0.52");
        today.setDay("2026-12-26");
        assertThat(pace()).as("only one weighing in the window now").isEqualTo("INSUFFICIENT_DATA null");
    }

    @Test
    void thePeriodFiltersTheListButNotTheTrend() throws Exception {
        for (int day = 1; day <= 25; day++) api.weigh(owner, "8" + day % 3, "2026-12-%02d".formatted(day));
        JsonNode all = api.weights(owner);
        assertThat(all.path("startDate").asString()).as("90 days by default").isEqualTo("2026-09-27");
        assertThat(all.path("endDate").asString()).isEqualTo("2026-12-25");
        assertThat(all.path("weights")).hasSize(25);

        JsonNode part = period("2026-12-10", "2026-12-12");
        assertThat(part.path("weights")).extracting(w -> w.path("weighedOn").asString()).containsExactly("2026-12-12", "2026-12-11", "2026-12-10");
        assertThat(part.path("weights").get(0)).as("the same trend in any period").isEqualTo(all.path("weights").get(13));
        assertThat(part.path("latest")).as("about today").isEqualTo(all.path("latest"));
        assertThat(part.path("weeklyPace")).isEqualTo(all.path("weeklyPace"));

        assertThat(period("2025-12-25", "2026-12-25").path("weights")).as("366 days").hasSize(25);
        for (String[] wrong : new String[][] {{"2025-12-24", "2026-12-25"}, {"2026-12-12", "2026-12-10"}, {"1899-12-01", "1899-12-31"}, {"-999999999-01-01", "-999999999-01-02"}})
            assertThat(api.send(get(WEIGHTS).param("startDate", wrong[0]).param("endDate", wrong[1]), null, owner).getStatus()).as(wrong[0]).isEqualTo(400);
        assertThat(api.send(get(WEIGHTS).param("endDate", "-999999999-01-01"), null, owner).getStatus()).isEqualTo(400);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "{}                                                  | 400 INVALID_REQUEST weightKg",
        "{'weightKg':29.99}                                  | 400 INVALID_REQUEST weightKg",
        "{'weightKg':250.01}                                 | 400 INVALID_REQUEST weightKg",
        "{'weightKg':80.123}                                 | 400 INVALID_REQUEST weightKg",
        "{'weightKg':'80'}                                   | 400 INVALID_REQUEST",
        "{'weightKg':80,'note':'a\\u0000b'}                  | 400 INVALID_REQUEST note",
        "{'weightKg':80,'weighedOn':'25/12/2026'}            | 400 INVALID_REQUEST",
        "{'weightKg':80,'weighedOn':'0206-12-25'}            | 400 INVALID_REQUEST weighedOn",
        "{'weightKg':80,'weighedOn':'2026-12-26'}            | 422 DATE_IN_FUTURE weighedOn",
        "{'weightKg':80,'trendKg':80}                        | 400 INVALID_REQUEST"
    })
    void anInvalidWeighingIsRefused(String body, String refusal) throws Exception {
        String json = body.replace('\'', '"');
        assertThat(api.refusal(post(WEIGHTS).header("Idempotency-Key", UUID.randomUUID().toString()), json, owner)).isEqualTo(refusal.strip());
        assertThat(api.refusal(post(PREVIEW), json, owner)).as("the preview refuses the same").isEqualTo(refusal.strip());
        assertThat(count(owner)).isZero();
    }

    @Test
    void theLimitsAreAccepted() throws Exception {
        api.weigh(owner, "30", "2026-12-24");
        api.created("{\"weightKg\":250,\"note\":\"" + "a".repeat(120) + "\"}", owner);
        assertThat(api.post(UUID.randomUUID().toString(), "{\"weightKg\":80,\"note\":\"" + "a".repeat(121) + "\"}", owner).getStatus()).isEqualTo(400);
        assertThat(count(owner)).isEqualTo(2);
    }

    /** 23:30 of 25/12 in Recife is already 26/12 in UTC. */
    @Test
    void theDayOfTheWeighingIsTheOneInRecife() throws Exception {
        today.set("2026-12-26T02:30:00Z");
        assertThat(api.weigh(owner, "80").path("weighedOn").asString()).isEqualTo("2026-12-25");
        today.set("2026-12-26T03:00:00Z");
        assertThat(api.weigh(owner, "80.8").path("weighedOn").asString()).isEqualTo("2026-12-26");
        assertThat(count(owner)).isEqualTo(2);
    }

    @Test
    void aWeighingOfAnotherAccountIsNotFoundAndStaysIntact() throws Exception {
        api.weigh(owner, "80");
        JsonNode theirs = api.weights(owner).path("latest");
        Account other = api.account();
        api.weigh(other, "60");

        assertThat(api.refusal(edit(theirs), "{\"weightKg\":99}", other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(remove(theirs), null, other)).isEqualTo("404 NOT_FOUND");
        assertThat(api.refusal(put(WEIGHTS + "/999999999").header("If-Match", match(0)), "{\"weightKg\":99}", other)).as("like an unknown id").isEqualTo("404 NOT_FOUND");
        assertThat(api.weights(other).path("weights")).extracting(w -> w.path("weightKg").asDouble()).containsExactly(60.0);
        assertThat(api.weights(owner).path("latest")).isEqualTo(theirs);
    }

    @Test
    void theHistoryReadsInAFixedNumberOfQueries() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        api.weigh(owner, "80");
        long one = queries(stats);
        for (int day = 1; day <= 24; day++) api.weigh(owner, "80", "2026-12-%02d".formatted(day));
        assertThat(queries(stats)).isEqualTo(one).as("the account and its weighings").isEqualTo(2);
    }

    @Test
    void theWeightAndTheNoteNeverReachTheLog(CapturedOutput output) throws Exception {
        String secret = "nota-pessoal-" + UUID.randomUUID();
        String body = "{\"weightKg\":73.91,\"note\":\"" + secret + "\"}";
        JsonNode weight = api.created(body, owner);
        api.send(edit(weight), body.replace("73.91", "273.91"), owner);
        api.send(edit(weight), body.substring(0, body.length() - 1), owner);
        api.send(put(WEIGHTS + "/" + weight.path("id").asLong()).header("If-Match", match(9)), body, owner);
        api.ok(post(PREVIEW), body, owner);
        api.send(post(PREVIEW), body.replace("73.91", "273.91"), owner);
        api.weights(owner);
        assertThat(output.getAll()).doesNotContain(secret, "73.91");
    }

    private List<Double> trends() throws Exception {
        List<Double> trends = new ArrayList<>();
        api.weights(owner).path("weights").forEach(w -> trends.add(w.path("trendKg").asDouble()));
        return trends;
    }

    private String pace() throws Exception {
        JsonNode pace = api.weights(owner).path("weeklyPace");
        return pace.path("status").asString() + " " + pace.path("changeKg");
    }

    private JsonNode period(String start, String end) throws Exception {
        return api.ok(get(WEIGHTS).param("startDate", LocalDate.parse(start).toString()).param("endDate", end), null, owner);
    }

    private long queries(Statistics stats) throws Exception {
        stats.clear();
        api.weights(owner);
        return stats.getPrepareStatementCount();
    }

    private long count(Account account) {
        return db.queryForObject("select count(*) from health_weight_log where user_id=?", Long.class, account.id());
    }

    private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder edit(JsonNode weight) {
        return put(WEIGHTS + "/" + weight.path("id").asLong()).header("If-Match", match(weight.path("version").asLong()));
    }

    private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder remove(JsonNode weight) {
        return delete(WEIGHTS + "/" + weight.path("id").asLong()).header("If-Match", match(weight.path("version").asLong()));
    }

    private static <T> T unchecked(Callable<T> call) {
        try { return call.call(); } catch (Exception e) { throw new CompletionException(e); }
    }
}
