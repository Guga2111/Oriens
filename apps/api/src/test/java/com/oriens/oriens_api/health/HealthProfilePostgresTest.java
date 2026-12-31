package com.oriens.oriens_api.health;

import com.oriens.oriens_api.health.HealthApi.Account;
import com.oriens.oriens_api.health.HealthApi.Today;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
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
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static com.oriens.oriens_api.health.HealthApi.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Task #322: the first steps, the limits and the plan over the HTTP API, on the real schema. */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-health-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-health-project"
})
@AutoConfigureMockMvc
@Import(HealthApi.Setup.class)
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
class HealthProfilePostgresTest {
    /** The person of the spec, who is 30 on 25/12/2026. */
    private static final String SPEC = body("\"goal\":\"LOSE\",\"targetWeightKg\":84,\"weeklyPaceKg\":0.25,\"weightKg\":90.5");
    private static final String DISMISSAL = PROFILE + "/invite-dismissal";
    private static final String PREVIEW = PROFILE + "/plan-preview";

    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService projectFiles;
    @Autowired HealthApi api;
    @Autowired Today today;
    @Autowired JdbcTemplate db;
    private Account owner;

    @BeforeEach
    void setup() {
        today.setDay("2026-12-25");
        owner = api.account();
    }

    @Test
    void theFirstStepsAreNotStartedThenDismissedThenComplete() throws Exception {
        MockHttpServletResponse none = api.send(get(PROFILE), null, owner);
        assertThat(none.getHeader("ETag")).as("the first save also needs a version").isEqualTo("\"0\"");
        JsonNode notStarted = api.read(none);
        assertThat(notStarted.path("status").asString()).isEqualTo("NOT_STARTED");
        assertThat(notStarted.path("version").asLong()).isZero();
        assertThat(notStarted.path("profile").isNull() && notStarted.path("plan").isNull()).isTrue();
        assertThat(rows()).as("reading creates nothing").isZero();

        JsonNode dismissed = api.ok(put(DISMISSAL), null, owner);
        assertThat(dismissed.path("status").asString()).isEqualTo("DISMISSED");
        assertThat(dismissed.path("version").asLong()).isEqualTo(1);
        assertThat(dismissed.path("profile").isNull() && dismissed.path("plan").isNull()).isTrue();
        assertThat(api.ok(put(DISMISSAL), null, owner)).as("repeating changes nothing").isEqualTo(dismissed);
        assertThat(api.profile(owner)).isEqualTo(dismissed);

        JsonNode complete = api.save(owner, 1, SPEC);
        assertThat(complete.path("status").asString()).isEqualTo("COMPLETE");
        assertThat(complete.path("version").asLong()).isEqualTo(2);
        JsonNode late = api.ok(put(DISMISSAL), null, owner);
        assertThat(late.path("status").asString()).as("a late dismissal never erases the profile").isEqualTo("COMPLETE");
        assertThat(late.path("version").asLong()).isEqualTo(2);
        assertThat(rows()).isEqualTo(1);
    }

    @Test
    void theFirstSaveAnswersThePlanOfTheSpecAndTheWeightBecomesTheFirstWeighing() throws Exception {
        JsonNode saved = api.save(owner, 0, SPEC);
        assertThat(saved.path("version").asLong()).isEqualTo(1);
        JsonNode plan = saved.path("plan");
        assertThat(plan.path("expenditureKcal").asInt()).isEqualTo(2900);
        assertThat(plan.path("kcal").asInt()).isEqualTo(2630);
        assertThat(plan.path("proteinG").asInt()).isEqualTo(158);
        assertThat(plan.path("carbsG").asInt()).isEqualTo(358);
        assertThat(plan.path("fatG").asInt()).isEqualTo(63);
        assertThat(plan.path("waterMl").asInt()).isEqualTo(3000);
        assertThat(plan.path("weeksToTarget").asInt()).isEqualTo(27);
        assertThat(plan.path("minimumApplied").asBoolean()).isFalse();

        JsonNode read = api.profile(owner);
        assertThat(read.path("profile").path("sex").asString()).isEqualTo("MALE");
        assertThat(read.path("profile").path("birthDate").asString()).isEqualTo("1996-06-15");
        assertThat(read.path("profile").path("heightCm").asInt()).isEqualTo(178);
        assertThat(read.path("profile").path("activityLevel").asString()).isEqualTo("MODERATE");
        assertThat(read.path("profile").path("goal").asString()).isEqualTo("LOSE");
        assertThat(read.path("profile").path("targetWeightKg").asDouble()).isEqualTo(84);
        assertThat(read.path("profile").path("weeklyPaceKg").asDouble()).isEqualTo(0.25);
        assertThat(read.path("profile").path("manualKcal").isNull()).isTrue();
        assertThat(read.path("plan").path("kcal").asInt()).isEqualTo(2630);

        JsonNode weights = api.weights(owner);
        assertThat(weights.path("weights")).hasSize(1);
        assertThat(weights.path("latest").path("weighedOn").asString()).isEqualTo("2026-12-25");
        assertThat(weights.path("latest").path("weightKg").asDouble()).isEqualTo(90.5);
        assertThat(weights.path("latest").path("trendKg").asDouble()).isEqualTo(90.5);
    }

    @Test
    void newWeighingsAndBirthdaysDoNotChangeTheGoalsUntilTheProfileIsEdited() throws Exception {
        JsonNode plan = api.save(owner, 0, SPEC).path("plan");
        today.setDay("2027-07-01"); // 31 years by now
        api.weigh(owner, "86");
        JsonNode same = api.profile(owner);
        assertThat(same.path("plan").path("calculatedOn").asString()).isEqualTo("2026-12-25");
        assertThat(same.path("plan").path("kcal").asInt()).isEqualTo(plan.path("kcal").asInt());
        assertThat(same.path("version").asLong()).isEqualTo(1);

        JsonNode edited = api.save(owner, 1, body("\"goal\":\"LOSE\",\"targetWeightKg\":84,\"weeklyPaceKg\":0.25")).path("plan");
        assertThat(edited.path("calculatedOn").asString()).isEqualTo("2027-07-01");
        assertThat(edited.path("weightKg").asDouble()).as("the base is the trend, not the scale")
            .isEqualTo(api.weights(owner).path("latest").path("trendKg").asDouble()).isEqualTo(86);
        // 860 + 1.112,5 - 155 + 5 = 1.822,5 x 1,55 = 2.824,9
        assertThat(edited.path("expenditureKcal").asInt()).isEqualTo(2820);
        assertThat(api.weights(owner).path("weights")).as("an edit without a weight weighs nothing").hasSize(1);
    }

    @Test
    void anEditIsBasedOnTheTrendAndAWeightInformedAgainCorrectsToday() throws Exception {
        api.save(owner, 0, SPEC);
        today.setDay("2026-12-26");
        api.created("{\"weightKg\":89.5,\"note\":\"Em jejum\"}", owner);
        assertThat(api.save(owner, 1, body("\"goal\":\"MAINTAIN\"")).path("plan").path("weightKg").asDouble()).isEqualTo(90.4);

        assertThat(api.save(owner, 2, body("\"goal\":\"MAINTAIN\",\"weightKg\":89")).path("plan").path("weightKg").asDouble()).isEqualTo(89);
        JsonNode latest = api.weights(owner).path("latest");
        assertThat(api.weights(owner).path("weights")).hasSize(2);
        assertThat(latest.path("weightKg").asDouble()).isEqualTo(89);
        assertThat(latest.path("trendKg").asDouble()).isEqualTo(90.35);
        assertThat(latest.path("note").asString()).as("the correction keeps the note").isEqualTo("Em jejum");
    }

    @Test
    void withoutAnyWeighingTheWeightIsRequired() throws Exception {
        String noWeight = body("\"goal\":\"MAINTAIN\"");
        assertThat(api.refusal(save(0), noWeight, owner)).isEqualTo("400 INVALID_REQUEST weightKg");
        api.weigh(owner, "80");
        assertThat(api.save(owner, 0, noWeight).path("plan").path("weightKg").asDouble()).isEqualTo(80);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "'birthDate':'2008-12-26'                           | 422 AGE_OUT_OF_RANGE birthDate",
        "'weeklyPaceKg':0.91                                | 422 PACE_TOO_FAST weeklyPaceKg",
        "'targetWeightKg':58.6                              | 422 TARGET_TOO_LOW targetWeightKg",
        "'targetWeightKg':90.5                              | 422 TARGET_AGAINST_GOAL targetWeightKg",
        "'manualKcal':1499                                  | 422 KCAL_OUT_OF_RANGE manualKcal",
        "'heightCm':119                                     | 400 INVALID_REQUEST heightCm",
        "'heightCm':231                                     | 400 INVALID_REQUEST heightCm",
        "'weightKg':29.9                                    | 400 INVALID_REQUEST weightKg",
        "'weightKg':250.1                                   | 400 INVALID_REQUEST weightKg",
        "'weightKg':80.555                                  | 400 INVALID_REQUEST weightKg",
        "'weeklyPaceKg':0                                   | 400 INVALID_REQUEST weeklyPaceKg",
        "'targetWeightKg':null                              | 400 INVALID_REQUEST targetWeightKg",
        "'sex':null                                         | 400 INVALID_REQUEST sex",
        "'sex':'OTHER'                                      | 400 INVALID_REQUEST",
        "'birthDate':'15/06/1996'                           | 400 INVALID_REQUEST",
        "'userId':1                                         | 400 INVALID_REQUEST"
    })
    void aProfileOutOfTheLimitsIsRefusedAndNothingIsSaved(String change, String refusal) throws Exception {
        String body = changed(change.replace('\'', '"'));
        assertThat(api.refusal(save(0), body, owner)).isEqualTo(refusal.strip());
        assertThat(api.refusal(post(PREVIEW), body, owner)).as("the preview refuses the same").isEqualTo(refusal.strip());
        assertThat(rows()).isZero();
        assertThat(weighings()).as("the weight is not kept either").isZero();
    }

    /** Task #327: the last step of the first steps shows the plan before anything is saved. */
    @ParameterizedTest
    @ValueSource(strings = {"\"goal\":\"LOSE\"", "\"manualKcal\":2000", "\"weeklyPaceKg\":0.75,\"heightCm\":150,\"targetWeightKg\":60,\"activityLevel\":\"SEDENTARY\",\"birthDate\":\"1946-06-15\",\"weightKg\":75"})
    void thePreviewIsThePlanThatTheSaveAnswersAndWritesNothing(String change) throws Exception {
        String body = changed(change);
        JsonNode preview = api.ok(post(PREVIEW), body, owner);
        assertThat(rows()).isZero();
        assertThat(weighings()).isZero();
        assertThat(api.profile(owner).path("status").asString()).isEqualTo("NOT_STARTED");
        assertThat(preview).isEqualTo(api.save(owner, 0, body).path("plan"));
    }

    @Test
    void thePreviewOfAnEditIsBasedOnTheTrendAndKeepsTheSavedPlan() throws Exception {
        String noWeight = body("\"goal\":\"MAINTAIN\"");
        assertThat(api.refusal(post(PREVIEW), noWeight, owner)).isEqualTo("400 INVALID_REQUEST weightKg");
        api.save(owner, 0, SPEC);
        JsonNode saved = api.profile(owner);
        today.setDay("2026-12-26");
        api.weigh(owner, "89.5");
        Account other = api.account();
        api.weigh(other, "60");

        JsonNode preview = api.ok(post(PREVIEW), noWeight, owner);
        assertThat(preview.path("weightKg").asDouble()).as("the trend of this account").isEqualTo(90.4);
        assertThat(api.profile(owner)).as("the plan and the version stay").isEqualTo(saved);
        assertThat(api.ok(post(PREVIEW), changed("\"weightKg\":89"), owner).path("weightKg").asDouble()).isEqualTo(89);
        assertThat(api.weights(owner).path("latest").path("weightKg").asDouble()).isEqualTo(89.5);
        assertThat(preview).isEqualTo(api.save(owner, 1, noWeight).path("plan"));
    }

    @Test
    void theEighteenthBirthdayOpensThePlanInRecifeAndNotInUtc() throws Exception {
        String birthday = changed("\"birthDate\":\"2008-12-26\"");
        today.set("2026-12-26T02:59:00Z"); // still 25/12, 23:59, in Recife
        assertThat(api.refusal(save(0), birthday, owner)).isEqualTo("422 AGE_OUT_OF_RANGE birthDate");
        today.set("2026-12-26T03:00:00Z");
        api.save(owner, 0, birthday);
        assertThat(api.weights(owner).path("latest").path("weighedOn").asString()).isEqualTo("2026-12-26");
    }

    @Test
    void theAnswerSaysWhenTheLowestCaloriesPrevail() throws Exception {
        JsonNode plan = api.save(owner, 0, "{\"sex\":\"FEMALE\",\"birthDate\":\"1966-06-15\",\"heightCm\":160,\"activityLevel\":\"SEDENTARY\","
            + "\"goal\":\"LOSE\",\"targetWeightKg\":50,\"weeklyPaceKg\":0.5,\"weightKg\":55}").path("plan");
        assertThat(plan.path("minimumApplied").asBoolean()).isTrue();
        assertThat(plan.path("kcal").asInt()).isEqualTo(1200);
    }

    @Test
    void aStaleOrMissingVersionIsRefused() throws Exception {
        assertThat(api.refusal(put(PROFILE), SPEC, owner)).isEqualTo("428 PRECONDITION_REQUIRED If-Match");
        assertThat(api.refusal(save(1), SPEC, owner)).as("nothing was saved yet").isEqualTo("409 VERSION_CONFLICT version");
        api.save(owner, 0, SPEC);
        api.save(owner, 1, changed("\"manualKcal\":2000"));

        assertThat(api.refusal(save(0), SPEC, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.refusal(save(1), SPEC, owner)).isEqualTo("409 VERSION_CONFLICT version");
        assertThat(api.profile(owner).path("profile").path("manualKcal").asInt()).isEqualTo(2000);
    }

    @Test
    void oneOfTwoFirstSavesAtTheSameTimeWinsAndTheOtherConflicts() throws Exception {
        for (int round = 0; round < 5; round++) {
            Account account = api.account();
            CyclicBarrier start = new CyclicBarrier(2);
            List<Future<Integer>> saves = new ArrayList<>();
            try (var threads = Executors.newFixedThreadPool(2)) {
                for (String kg : List.of("90.5", "91.5")) saves.add(threads.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return api.send(save(0), changed("\"weightKg\":" + kg), account).getStatus();
                }));
            }
            assertThat(List.of(saves.get(0).get(), saves.get(1).get())).containsExactlyInAnyOrder(200, 409);
            JsonNode saved = api.profile(account);
            assertThat(saved.path("version").asLong()).isEqualTo(1);
            assertThat(api.weights(account).path("latest").path("weightKg").asDouble()).as("the weighing of the save that won")
                .isEqualTo(saved.path("plan").path("weightKg").asDouble());
        }
    }

    @Test
    void eachAccountOnlySeesAndChangesItsOwnProfile() throws Exception {
        JsonNode mine = api.save(owner, 0, SPEC);
        Account other = api.account();

        assertThat(api.profile(other).path("status").asString()).isEqualTo("NOT_STARTED");
        assertThat(api.weights(other).path("latest").isNull()).isTrue();
        assertThat(api.refusal(save(1), SPEC, other)).as("the version of another account opens nothing").isEqualTo("409 VERSION_CONFLICT version");
        api.ok(put(DISMISSAL), null, other);
        api.save(other, 1, body("\"goal\":\"MAINTAIN\",\"weightKg\":70"));

        assertThat(api.profile(owner).path("version")).isEqualTo(mine.path("version"));
        assertThat(api.profile(owner).path("plan").path("kcal").asInt()).isEqualTo(2630);
        assertThat(api.weights(owner).path("latest").path("weightKg").asDouble()).isEqualTo(90.5);
    }

    /** The schema refuses by itself what the service never writes. */
    @Test
    void theDatabaseKeepsOneWholeProfilePerAccount() {
        db.update("insert into health_profile(user_id,invite_seen_at,version) values(?,now(),1)", owner.id());
        assertThatThrownBy(() -> db.update("insert into health_profile(user_id,invite_seen_at,version) values(?,now(),1)", owner.id()))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_health_profile_user");
        String set = "update health_profile set sex='MALE',birth_date='1996-06-15',height_cm=178,activity_level='LIGHT',plan_weight_kg=80,planned_on=current_date,";
        for (var broken : List.of(List.of("update health_profile set sex='MALE'", "ck_health_profile_whole"),
                List.of(set + "goal='LOSE'", "ck_health_profile_goal"),
                List.of(set + "goal='MAINTAIN',weekly_pace_kg=0.5", "ck_health_profile_goal"),
                List.of(set + "goal='MAINTAIN',manual_kcal=1400", "ck_health_profile_manual_kcal"),
                List.of("update health_profile set manual_kcal=2000", "ck_health_profile_manual_kcal")))
            assertThatThrownBy(() -> db.update(broken.get(0) + " where user_id=?", owner.id()))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining(broken.get(1));
    }

    @Test
    void thePhysicalDataNeverReachesTheLog(CapturedOutput output) throws Exception {
        String marked = "{\"sex\":\"FEMALE\",\"birthDate\":\"1987-03-29\",\"heightCm\":167,\"activityLevel\":\"LIGHT\",\"goal\":\"LOSE\","
            + "\"targetWeightKg\":71.37,\"weeklyPaceKg\":0.37,\"weightKg\":83.73}";
        api.save(owner, 0, marked);
        api.send(save(0), marked, owner);
        api.send(save(1), marked.replace("0.37", "2.37"), owner);
        api.send(save(1), marked.replace("83.73", "883.73"), owner);
        api.send(save(1), marked.substring(0, marked.length() - 1), owner);
        api.ok(post(PREVIEW), marked, owner);
        api.send(post(PREVIEW), marked.replace("0.37", "2.37"), owner);
        api.profile(owner);
        assertThat(output.getAll()).doesNotContain("1987-03-29", "71.37", "83.73");
    }

    private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder save(long version) {
        return put(PROFILE).header("If-Match", match(version));
    }

    private static String body(String goal) {
        return "{\"sex\":\"MALE\",\"birthDate\":\"1996-06-15\",\"heightCm\":178,\"activityLevel\":\"MODERATE\"," + goal + "}";
    }

    /** The body of the spec with one field replaced or added. */
    private String changed(String field) {
        var fields = (tools.jackson.databind.node.ObjectNode) api.json().readTree(SPEC);
        api.json().readTree("{" + field.strip() + "}").properties().forEach(change -> fields.set(change.getKey(), change.getValue()));
        return fields.toString();
    }

    private long rows() { return db.queryForObject("select count(*) from health_profile where user_id=?", Long.class, owner.id()); }

    private long weighings() { return db.queryForObject("select count(*) from health_weight_log where user_id=?", Long.class, owner.id()); }
}
