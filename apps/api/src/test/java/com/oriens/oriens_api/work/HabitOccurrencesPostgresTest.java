package com.oriens.oriens_api.work;

import com.oriens.oriens_api.controller.HabitController;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.statistics.HabitViews;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.service.HabitService;
import com.oriens.oriens_api.service.TaskServiceImpl;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.sql.DataSource;
import java.lang.reflect.Proxy;
import java.security.MessageDigest;
import java.sql.Connection;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = WorkApiPostgresTest.App.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.jpa.open-in-view=false",
    "spring.jpa.show-sql=false",
    "spring.jpa.properties.hibernate.jdbc.time_zone=UTC",
    "spring.task.scheduling.enabled=false"
})
@AutoConfigureMockMvc
@Import({HabitController.class, HabitService.class})
@PostgresTest
class HabitOccurrencesPostgresTest {
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService files;
    @MockitoBean TaskServiceImpl legacy;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired DataSource dataSource;
    @Autowired PlatformTransactionManager transactions;
    @Autowired UserRepository users;
    @Autowired HabitService habits;

    private Long owner;
    private Long stranger;
    private RequestPostProcessor token;
    private RequestPostProcessor other;

    @BeforeEach
    void setup() {
        owner = createUser();
        stranger = createUser();
        token = SignedIn.as(users.findById(owner).orElseThrow().getEmail(), "USER");
        other = SignedIn.as(users.findById(stranger).orElseThrow().getEmail(), "USER");
    }

    private Long createUser() {
        User u = new User();
        u.setName("Pessoa Hábitos");
        u.setEmail(UUID.randomUUID() + "@example.invalid");
        u.setPassword("synthetic");
        return users.save(u).getId();
    }

    private JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    @Test
    void occurrencesEnforcesOwnershipAndRangeValidation() throws Exception {
        String base = "/api/v1/habits/user/" + owner + "/occurrences";
        // Foreign user gets 404 (IDOR protection)
        mvc.perform(get(base + "?startDate=2026-11-13&endDate=2026-11-13").with(other))
            .andExpect(status().isNotFound());
        // Invalid range: endDate < startDate -> 400
        mvc.perform(get(base + "?startDate=2026-11-14&endDate=2026-11-13").with(token))
            .andExpect(status().isBadRequest());
        // Invalid range: 32 days (> 31 inclusive) -> 400
        mvc.perform(get(base + "?startDate=2026-11-01&endDate=2026-12-02").with(token))
            .andExpect(status().isBadRequest());
        // Boundary: 31 inclusive days -> 200
        mvc.perform(get(base + "?startDate=2026-11-01&endDate=2026-12-01").with(token))
            .andExpect(status().isOk());
    }

    @Test
    void occurrencesProjectsFixedWeeklyUpcomingOptionalShortenedWeekAndFiltersPausedOrArchived() throws Exception {
        // Test clock in WorkApiPostgresTest.App is 2026-11-13 (Friday, Recife)
        var fixed = habits.create(owner, new HabitViews.Input("Ler", List.of(5, 6), null, LocalDate.parse("2026-11-13"), null, null));
        var weekly = habits.create(owner, new HabitViews.Input("Treinar", null, 5, LocalDate.parse("2026-11-13"), null, null));
        var paused = habits.create(owner, new HabitViews.Input("Meditar", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        habits.pause(owner, paused.id(), new HabitViews.PauseInput(0L, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-13")));
        var archived = habits.create(owner, new HabitViews.Input("Arquivado", List.of(5, 6), null, LocalDate.parse("2026-11-13"), null, null));
        habits.archive(owner, archived.id(), 0L); // archived_on = 2026-11-14 -> outside from 2026-11-14

        // Backdate weekly habit to Wednesday 2026-11-11 (5 flexible days in week -> prorated quota = 4)
        db.update("update habits set created_on='2026-11-11', start_date='2026-11-11' where id=?", weekly.id());
        db.update("update habit_schedules set start_date='2026-11-11' where habit_id=?", weekly.id());
        habits.execute(owner, weekly.id(), LocalDate.parse("2026-11-11"), new HabitViews.Execution(0L, true));

        // Today (2026-11-13): fixed PENDING, weekly PENDING (1 of 4), archived PENDING (still active today), paused omitted
        JsonNode todayOccurrences = body(mvc.perform(get("/api/v1/habits/user/" + owner + "/occurrences?startDate=2026-11-13&endDate=2026-11-13")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(todayOccurrences.size()).isEqualTo(3);

        JsonNode lerToday = findByHabitId(todayOccurrences, fixed.id());
        assertThat(lerToday.path("state").asText()).isEqualTo("PENDING");
        assertThat(lerToday.path("weeklyTarget").isNull()).isTrue();
        assertThat(lerToday.path("weekDone").isNull()).isTrue();

        JsonNode treinarToday = findByHabitId(todayOccurrences, weekly.id());
        assertThat(treinarToday.path("state").asText()).isEqualTo("PENDING");
        assertThat(treinarToday.path("weeklyTarget").asInt()).isEqualTo(4);
        assertThat(treinarToday.path("weekDone").asInt()).isEqualTo(1);

        // Thursday 2026-11-12: weekly is OPTIONAL (open day without charged quota), fixed is OUTSIDE
        JsonNode thuOccurrences = body(mvc.perform(get("/api/v1/habits/user/" + owner + "/occurrences?startDate=2026-11-12&endDate=2026-11-12")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(thuOccurrences.size()).isEqualTo(1);
        assertThat(thuOccurrences.get(0).path("habitId").asLong()).isEqualTo(weekly.id());
        assertThat(thuOccurrences.get(0).path("state").asText()).isEqualTo("OPTIONAL");
        assertThat(thuOccurrences.get(0).path("weeklyTarget").asInt()).isEqualTo(4);
        assertThat(thuOccurrences.get(0).path("weekDone").asInt()).isEqualTo(1);

        // Future Saturday 2026-11-14: fixed is UPCOMING, weekly is omitted, archived is omitted
        JsonNode futureOccurrences = body(mvc.perform(get("/api/v1/habits/user/" + owner + "/occurrences?startDate=2026-11-14&endDate=2026-11-14")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(futureOccurrences.size()).isEqualTo(1);
        assertThat(futureOccurrences.get(0).path("habitId").asLong()).isEqualTo(fixed.id());
        assertThat(futureOccurrences.get(0).path("state").asText()).isEqualTo("UPCOMING");
    }

    @Test
    void occurrencesUsesBoundedBatchQueriesWithoutNPlusOne() {
        AtomicInteger statements = new AtomicInteger();
        DataSource countingDs = countingDataSource(dataSource, statements);
        var clock = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneOffset.UTC);
        var countedService = new HabitService(new JdbcTemplate(countingDs), clock);

        habits.create(owner, new HabitViews.Input("Hábito 1", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        statements.set(0);
        var oneHabit = countedService.occurrences(owner, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-13"));
        int queriesForOne = statements.get();
        assertThat(oneHabit).hasSize(1);
        assertThat(queriesForOne).isEqualTo(4);

        for (int i = 2; i <= 15; i++) {
            habits.create(owner, new HabitViews.Input("Hábito " + i, List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        }
        statements.set(0);
        var fifteenHabits = countedService.occurrences(owner, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-19"));
        int queriesForFifteen = statements.get();
        assertThat(fifteenHabits).hasSize(15);
        assertThat(queriesForFifteen).isEqualTo(queriesForOne);
    }

    @Test
    void executeToggleIsIdempotentHandlesVersionConflictAndUsesForNoKeyUpdateLock() throws Exception {
        var habit = habits.create(owner, new HabitViews.Input("Alongar", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        String execPath = "/api/v1/habits/user/" + owner + "/" + habit.id() + "/executions/2026-11-13";

        // Mark done -> version 1
        JsonNode marked = body(mvc.perform(put(execPath).with(token).contentType("application/json")
            .content("{\"version\":0,\"completed\":true}")).andExpect(status().isOk()).andReturn());
        assertThat(marked.path("version").asLong()).isEqualTo(1L);

        // Idempotent repeat with current version keeps version 1 and 1 execution row
        JsonNode repeated = body(mvc.perform(put(execPath).with(token).contentType("application/json")
            .content("{\"version\":1,\"completed\":true}")).andExpect(status().isOk()).andReturn());
        assertThat(repeated.path("version").asLong()).isEqualTo(1L);
        assertThat(db.queryForObject("select count(*) from habit_executions where habit_id=?", Long.class, habit.id())).isEqualTo(1L);

        // Reopen -> version 2 and 0 execution rows
        JsonNode reopened = body(mvc.perform(put(execPath).with(token).contentType("application/json")
            .content("{\"version\":1,\"completed\":false}")).andExpect(status().isOk()).andReturn());
        assertThat(reopened.path("version").asLong()).isEqualTo(2L);
        assertThat(db.queryForObject("select count(*) from habit_executions where habit_id=?", Long.class, habit.id())).isZero();

        // Concurrent double tap with same version -> exactly one succeeds and one fails with VERSION_CONFLICT
        var pool = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> tap = () -> {
                try {
                    habits.execute(owner, habit.id(), LocalDate.parse("2026-11-13"), new HabitViews.Execution(2L, true));
                    return true;
                } catch (WorkDomainException e) {
                    assertThat(e.getCode()).isEqualTo("VERSION_CONFLICT");
                    return false;
                }
            };
            var first = pool.submit(tap);
            var second = pool.submit(tap);
            assertThat(List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(true, false);

            // Prove FOR NO KEY UPDATE compatibility: while a transaction holds HabitService's owner lock,
            // another transaction inserting a child row referencing users(id) (which takes FOR KEY SHARE) does not block.
            Long tagId = db.queryForObject(
                "insert into tags(user_id,name,color,is_default,allow_negative,created_at) values(?,?,'#781336',false,true,now()) returning id",
                Long.class, owner, "LockCheck");
            var locked = new CountDownLatch(1);
            var release = new CountDownLatch(1);
            var tx = new TransactionTemplate(transactions);
            var holder = pool.submit(() -> tx.execute(status -> {
                habits.execute(owner, habit.id(), LocalDate.parse("2026-11-13"), new HabitViews.Execution(3L, false));
                locked.countDown();
                try {
                    assertThat(release.await(10, TimeUnit.SECONDS)).isTrue();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return null;
            }));
            assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();
            var fkInsert = pool.submit(() -> tx.execute(status -> db.update(
                "insert into financial_entry(user_id,tag_id,amount,entry_date,description,is_recurring,created_at) values(?,?,-1.00,'2026-11-13','Compat',false,now())",
                owner, tagId)));
            assertThat(fkInsert.get(5, TimeUnit.SECONDS)).isEqualTo(1);
            release.countDown();
            holder.get(10, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void startTimePersistsAcrossRevisionsTakesEffectTomorrowAndAllowsNullLegacyRevisions() throws Exception {
        String base = "/api/v1/habits/user/" + owner;

        // Create habit with startTime 07:00:00 (today is 2026-11-13, Friday)
        JsonNode timed = body(mvc.perform(post(base).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Estudar SQL\",\"weekdays\":[5,6,7],\"startDate\":\"2026-11-13\",\"startTime\":\"07:00:00\"}"))
            .andExpect(status().isCreated()).andReturn());
        long timedId = timed.path("id").asLong();
        assertThat(timed.path("startTime").asText()).isEqualTo("07:00:00");
        assertThat(timed.path("schedules").get(0).path("startTime").asText()).isEqualTo("07:00:00");

        // Create habit without startTime (legacy null behavior)
        JsonNode untimed = body(mvc.perform(post(base).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Ler 10 páginas\",\"weekdays\":[5,6],\"startDate\":\"2026-11-13\"}"))
            .andExpect(status().isCreated()).andReturn());
        long untimedId = untimed.path("id").asLong();
        assertThat(untimed.path("startTime").isNull()).isTrue();
        assertThat(untimed.path("schedules").get(0).path("startTime").isNull()).isTrue();

        // Update timed habit mid-week to 19:30:00 -> effective tomorrow (2026-11-14)
        JsonNode updated = body(mvc.perform(put(base + "/" + timedId).with(token)
            .contentType("application/json")
            .content("{\"version\":0,\"name\":\"Estudar SQL\",\"weekdays\":[5,6,7],\"startTime\":\"19:30:00\"}"))
            .andExpect(status().isOk()).andReturn());
        // Today's active startTime remains 07:00:00; schedules has two revisions
        assertThat(updated.path("startTime").asText()).isEqualTo("07:00:00");
        assertThat(updated.path("schedules").size()).isEqualTo(2);
        assertThat(updated.path("schedules").get(0).path("endDate").asText()).isEqualTo("2026-11-13");
        assertThat(updated.path("schedules").get(0).path("startTime").asText()).isEqualTo("07:00:00");
        assertThat(updated.path("schedules").get(1).path("startDate").asText()).isEqualTo("2026-11-14");
        assertThat(updated.path("schedules").get(1).path("startTime").asText()).isEqualTo("19:30:00");

        // Occurrences on today (2026-11-13) keep 07:00:00; tomorrow (2026-11-14) assumes 19:30:00
        JsonNode todayOccs = body(mvc.perform(get(base + "/occurrences?startDate=2026-11-13&endDate=2026-11-13")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(findByHabitId(todayOccs, timedId).path("startTime").asText()).isEqualTo("07:00:00");
        assertThat(findByHabitId(todayOccs, untimedId).path("startTime").isNull()).isTrue();

        JsonNode tomorrowOccs = body(mvc.perform(get(base + "/occurrences?startDate=2026-11-14&endDate=2026-11-14")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(findByHabitId(tomorrowOccs, timedId).path("startTime").asText()).isEqualTo("19:30:00");
        assertThat(findByHabitId(tomorrowOccs, untimedId).path("startTime").isNull()).isTrue();

        // Summary on tomorrow (with a Saturday clock) returns the new startTime 19:30:00
        var saturdayService = new HabitService(db, Clock.fixed(Instant.parse("2026-11-14T15:00:00Z"), ZoneOffset.UTC));
        var saturdaySummary = saturdayService.summary(owner, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-14"));
        var timedSummary = saturdaySummary.habits().stream().filter(h -> h.id().equals(timedId)).findFirst().orElseThrow();
        assertThat(timedSummary.startTime()).isEqualTo(LocalTime.of(19, 30));

        // Clearing startTime to null takes effect tomorrow while today keeps 07:00:00
        JsonNode cleared = body(mvc.perform(put(base + "/" + timedId).with(token)
            .contentType("application/json")
            .content("{\"version\":1,\"name\":\"Estudar SQL\",\"weekdays\":[5,6,7],\"startTime\":null}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(cleared.path("startTime").asText()).isEqualTo("07:00:00");
        assertThat(cleared.path("schedules").get(1).path("startTime").isNull()).isTrue();
    }

    @Test
    void idempotencyHashWithoutStartTimeMatchesPreV19Receipts() throws Exception {
        String base = "/api/v1/habits/user/" + owner;
        String key = UUID.randomUUID().toString();
        String legacyPayload = "{\"name\":\"Meditar\",\"weekdays\":[5,1],\"startDate\":\"2026-11-13\"}";

        JsonNode first = body(mvc.perform(post(base).with(token)
            .header("Idempotency-Key", key)
            .contentType("application/json")
            .content(legacyPayload))
            .andExpect(status().isCreated()).andReturn());

        // Compute the exact pre-V19 canonical JSON hash (sorted keys, sorted weekdays, no weeklyTarget, no startTime)
        String preV19CanonicalJson = "{\"endDate\":null,\"name\":\"Meditar\",\"startDate\":\"2026-11-13\",\"weekdays\":[1,5]}";
        String expectedPreV19Hash = HexFormat.of().formatHex(
            MessageDigest.getInstance("SHA-256").digest(preV19CanonicalJson.getBytes(java.nio.charset.StandardCharsets.UTF_8)));

        String storedHash = db.queryForObject(
            "select payload_sha256 from creation_receipts where user_id=? and operation='habit:create' and idempotency_key=?::uuid",
            String.class, owner, key);
        assertThat(storedHash).isEqualTo(expectedPreV19Hash);

        // Retrying with explicit startTime: null replays cleanly with the same habit ID
        JsonNode replayed = body(mvc.perform(post(base).with(token)
            .header("Idempotency-Key", key)
            .contentType("application/json")
            .content("{\"name\":\"Meditar\",\"weekdays\":[1,5],\"startDate\":\"2026-11-13\",\"startTime\":null}"))
            .andExpect(status().isCreated()).andReturn());
        assertThat(replayed.path("id").asLong()).isEqualTo(first.path("id").asLong());

        // Retrying with a non-null startTime under the same key conflicts (409 IDEMPOTENCY_CONFLICT)
        mvc.perform(post(base).with(token)
            .header("Idempotency-Key", key)
            .contentType("application/json")
            .content("{\"name\":\"Meditar\",\"weekdays\":[1,5],\"startDate\":\"2026-11-13\",\"startTime\":\"08:00:00\"}"))
            .andExpect(status().isConflict());
    }

    @Test
    void resumePauseEnforcesOwnershipVersionAndPreservesPastDays() throws Exception {
        // Test clock is 2026-11-13 (Friday).
        var habit = habits.create(owner, new HabitViews.Input("Ler", List.of(1, 2, 3, 4, 5, 6, 7), null, LocalDate.parse("2026-11-13"), null, null));
        // Backdate habit to 2026-11-05 so we can test past-started active pause and already-ended pause.
        db.update("update habits set created_on='2026-11-05', start_date='2026-11-05' where id=?", habit.id());
        db.update("update habit_schedules set start_date='2026-11-05' where habit_id=?", habit.id());
        // Insert an already-ended past pause (2026-11-06..2026-11-07) and an active pause started in the past (2026-11-10..2026-11-15)
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,'2026-11-06','2026-11-07')", habit.id(), owner);
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,'2026-11-10','2026-11-15')", habit.id(), owner);
        // Also create a future pause (2026-11-20..2026-11-25) via API (version 0 -> 1)
        habits.pause(owner, habit.id(), new HabitViews.PauseInput(0L, LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-25")));

        String base = "/api/v1/habits/user/" + owner + "/" + habit.id() + "/pauses";

        // Foreign user -> 404
        mvc.perform(delete(base + "/2026-11-10").with(other).header("If-Match", "\"1\""))
            .andExpect(status().isNotFound());
        // Non-existent pause -> 404
        mvc.perform(delete(base + "/2026-11-11").with(token).header("If-Match", "\"1\""))
            .andExpect(status().isNotFound());
        // Missing If-Match -> 428
        mvc.perform(delete(base + "/2026-11-10").with(token))
            .andExpect(status().isPreconditionRequired());
        // Stale If-Match -> 409
        mvc.perform(delete(base + "/2026-11-10").with(token).header("If-Match", "\"0\""))
            .andExpect(status().isConflict());
        // Already-ended pause -> 400
        mvc.perform(delete(base + "/2026-11-06").with(token).header("If-Match", "\"1\""))
            .andExpect(status().isBadRequest());

        // Resume active pause started in the past (2026-11-10..2026-11-15) -> truncated to 2026-11-12, version 1 -> 2, today becomes PENDING
        JsonNode resumedActive = body(mvc.perform(delete(base + "/2026-11-10").with(token).header("If-Match", "\"1\""))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"2\""))
            .andReturn());
        assertThat(resumedActive.path("version").asLong()).isEqualTo(2L);
        assertThat(resumedActive.path("days").get(0).path("state").asText()).isEqualTo("PENDING");
        LocalDate truncatedEnd = db.queryForObject(
            "select end_date from habit_pauses where habit_id=? and start_date='2026-11-10'", LocalDate.class, habit.id());
        assertThat(truncatedEnd).isEqualTo(LocalDate.parse("2026-11-12"));

        // Resume future pause (2026-11-20..2026-11-25) -> row deleted, version 2 -> 3
        JsonNode resumedFuture = body(mvc.perform(delete(base + "/2026-11-20").with(token).header("If-Match", "\"2\""))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"3\""))
            .andReturn());
        assertThat(resumedFuture.path("version").asLong()).isEqualTo(3L);
        assertThat(db.queryForObject("select count(*) from habit_pauses where habit_id=? and start_date='2026-11-20'", Long.class, habit.id())).isZero();

        // Pause starting today (2026-11-13..2026-11-14) then resume -> row deleted completely, version 4 -> 5
        habits.pause(owner, habit.id(), new HabitViews.PauseInput(3L, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-14")));
        JsonNode resumedToday = body(mvc.perform(delete(base + "/2026-11-13").with(token).header("If-Match", "\"4\""))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"5\""))
            .andReturn());
        assertThat(resumedToday.path("version").asLong()).isEqualTo(5L);
        assertThat(resumedToday.path("days").get(0).path("state").asText()).isEqualTo("PENDING");
        assertThat(db.queryForObject("select count(*) from habit_pauses where habit_id=? and start_date='2026-11-13'", Long.class, habit.id())).isZero();
    }

    @Test
    void summaryAndMutationsExposeCurrentAndLongestStreakAcrossFullHistory() throws Exception {
        // Test clock is 2026-11-13 (Friday).
        var fixed = habits.create(owner, new HabitViews.Input("Estudar", List.of(1, 2, 3, 4, 5, 6, 7), null, LocalDate.parse("2026-11-13"), null, null));
        db.update("update habits set created_on='2026-11-01', start_date='2026-11-01' where id=?", fixed.id());
        db.update("update habit_schedules set start_date='2026-11-01' where habit_id=?", fixed.id());
        // Streak of 5 (Nov 1..5), miss Nov 6, then streak of 3 (Nov 10..12), today Nov 13 PENDING
        for (String day : List.of("2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-10", "2026-11-11", "2026-11-12")) {
            db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,?::date)", fixed.id(), owner, day);
        }

        // Query only a narrow 3-day window (Nov 11..13) — streak must still reflect the full history (longest=5, current=3)
        JsonNode summary = body(mvc.perform(get("/api/v1/habits/user/" + owner + "?startDate=2026-11-11&endDate=2026-11-13").with(token))
            .andExpect(status().isOk()).andReturn());
        JsonNode habitNode = summary.path("habits").get(0);
        assertThat(habitNode.path("currentStreak").asInt()).isEqualTo(3);
        assertThat(habitNode.path("longestStreak").asInt()).isEqualTo(5);

        // Marking today DONE increments currentStreak to 4 while longestStreak remains 5
        JsonNode afterDone = body(mvc.perform(put("/api/v1/habits/user/" + owner + "/" + fixed.id() + "/executions/2026-11-13")
            .with(token).contentType("application/json").content("{\"version\":0,\"completed\":true}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(afterDone.path("currentStreak").asInt()).isEqualTo(4);
        assertThat(afterDone.path("longestStreak").asInt()).isEqualTo(5);
    }

    @Test
    void unarchiveArchivedTodayClearsArchivedOnWithoutExtraPausesAndIsIdempotent() throws Exception {
        String base = "/api/v1/habits/user/" + owner;
        var habit = habits.create(owner, new HabitViews.Input("Ler", List.of(5, 6), null, LocalDate.parse("2026-11-13"), null, null));
        // Archive today (2026-11-13) -> archived_on = 2026-11-14, version 0 -> 1
        var archived = habits.archive(owner, habit.id(), 0L);
        assertThat(archived.archivedOn()).isEqualTo(LocalDate.parse("2026-11-14"));

        // Unarchive -> archivedOn = null, version 1 -> 2, no pauses inserted
        JsonNode unarchived = body(mvc.perform(post(base + "/" + habit.id() + "/unarchive").with(token)
            .contentType("application/json").content("{\"version\":1}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(unarchived.path("archivedOn").isNull()).isTrue();
        assertThat(unarchived.path("version").asLong()).isEqualTo(2L);
        assertThat(unarchived.path("pauses").size()).isZero();
        assertThat(unarchived.path("days").get(0).path("state").asText()).isEqualTo("PENDING");
        assertThat(db.queryForObject("select count(*) from habit_pauses where habit_id=?", Long.class, habit.id())).isZero();

        // Future occurrence on Saturday 2026-11-14 is active again (UPCOMING)
        JsonNode tomorrowOccs = body(mvc.perform(get(base + "/occurrences?startDate=2026-11-14&endDate=2026-11-14")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(findByHabitId(tomorrowOccs, habit.id()).path("state").asText()).isEqualTo("UPCOMING");

        // Idempotent second unarchive keeps version 2 and inserts no pauses
        JsonNode repeated = body(mvc.perform(post(base + "/" + habit.id() + "/unarchive").with(token)
            .contentType("application/json").content("{\"version\":2}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(repeated.path("version").asLong()).isEqualTo(2L);
        assertThat(repeated.path("archivedOn").isNull()).isTrue();
        assertThat(db.queryForObject("select count(*) from habit_pauses where habit_id=?", Long.class, habit.id())).isZero();
    }

    @Test
    void unarchiveArchivedInPastInsertsAutomaticPauseAndPreservesHistoryAndStreak() throws Exception {
        // Test clock is 2026-11-13 (Friday).
        String base = "/api/v1/habits/user/" + owner;
        var habit = habits.create(owner, new HabitViews.Input("Correr", List.of(1, 2, 3, 4, 5, 6, 7), null, LocalDate.parse("2026-11-13"), null, null));
        db.update("update habits set created_on='2026-11-01', start_date='2026-11-01', archived_on='2026-11-05' where id=?", habit.id());
        db.update("update habit_schedules set start_date='2026-11-01' where habit_id=?", habit.id());
        for (String day : List.of("2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04")) {
            db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,?::date)", habit.id(), owner, day);
        }

        JsonNode unarchived = body(mvc.perform(post(base + "/" + habit.id() + "/unarchive").with(token)
            .contentType("application/json").content("{\"version\":0}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(unarchived.path("archivedOn").isNull()).isTrue();
        assertThat(unarchived.path("version").asLong()).isEqualTo(1L);
        assertThat(unarchived.path("pauses").size()).isEqualTo(1);
        assertThat(unarchived.path("pauses").get(0).path("startDate").asText()).isEqualTo("2026-11-05");
        assertThat(unarchived.path("pauses").get(0).path("endDate").asText()).isEqualTo("2026-11-12");
        assertThat(unarchived.path("days").get(0).path("state").asText()).isEqualTo("PENDING");
        assertThat(unarchived.path("currentStreak").asInt()).isEqualTo(4);
        assertThat(unarchived.path("longestStreak").asInt()).isEqualTo(4);

        // Full window Nov 1..13: archived days are PAUSED (never MISSED), prior executions and adherence preserved
        JsonNode summary = body(mvc.perform(get(base + "?startDate=2026-11-01&endDate=2026-11-13").with(token))
            .andExpect(status().isOk()).andReturn());
        JsonNode hNode = summary.path("habits").get(0);
        List<String> states = new java.util.ArrayList<>();
        hNode.path("days").forEach(d -> states.add(d.path("state").asText()));
        assertThat(states).containsExactly(
            "DONE", "DONE", "DONE", "DONE",
            "PAUSED", "PAUSED", "PAUSED", "PAUSED", "PAUSED", "PAUSED", "PAUSED", "PAUSED",
            "PENDING"
        );
        assertThat(hNode.path("completed").asLong()).isEqualTo(4L);
        assertThat(hNode.path("expected").asLong()).isEqualTo(5L);

        // Today is executable again and continues the streak to 5
        JsonNode executed = body(mvc.perform(put(base + "/" + habit.id() + "/executions/2026-11-13").with(token)
            .contentType("application/json").content("{\"version\":1,\"completed\":true}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(executed.path("currentStreak").asInt()).isEqualTo(5);
        assertThat(executed.path("longestStreak").asInt()).isEqualTo(5);
    }

    @Test
    void unarchiveWithOverlappingPausesAndExecutionsAvoidsPkCollisionAndOverlaps() throws Exception {
        // Test clock is 2026-11-13 (Friday).
        String base = "/api/v1/habits/user/" + owner;
        var habit = habits.create(owner, new HabitViews.Input("Escrever", List.of(1, 2, 3, 4, 5, 6, 7), null, LocalDate.parse("2026-11-13"), null, null));
        db.update("update habits set created_on='2026-11-01', start_date='2026-11-01', archived_on='2026-11-04' where id=?", habit.id());
        db.update("update habit_schedules set start_date='2026-11-01' where habit_id=?", habit.id());
        // Overlapping pauses across start, middle and end of [2026-11-04, 2026-11-12] plus an execution inside
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,'2026-11-02','2026-11-05')", habit.id(), owner);
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,'2026-11-08','2026-11-09')", habit.id(), owner);
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,'2026-11-12','2026-11-15')", habit.id(), owner);
        db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,'2026-11-10')", habit.id(), owner);

        JsonNode unarchived = body(mvc.perform(post(base + "/" + habit.id() + "/unarchive").with(token)
            .contentType("application/json").content("{\"version\":0}"))
            .andExpect(status().isOk()).andReturn());
        assertThat(unarchived.path("archivedOn").isNull()).isTrue();
        assertThat(unarchived.path("version").asLong()).isEqualTo(1L);

        List<String> ranges = db.query(
            "select start_date::text || '..' || end_date::text from habit_pauses where habit_id=? order by start_date",
            (r, i) -> r.getString(1), habit.id());
        assertThat(ranges).containsExactly(
            "2026-11-02..2026-11-05",
            "2026-11-06..2026-11-07",
            "2026-11-08..2026-11-09",
            "2026-11-11..2026-11-11",
            "2026-11-12..2026-11-15"
        );

        // No day in the archived span became MISSED; 2026-11-10 stayed DONE
        JsonNode summary = body(mvc.perform(get(base + "?startDate=2026-11-04&endDate=2026-11-12").with(token))
            .andExpect(status().isOk()).andReturn());
        List<String> states = new java.util.ArrayList<>();
        summary.path("habits").get(0).path("days").forEach(d -> states.add(d.path("state").asText()));
        assertThat(states).doesNotContain("MISSED");
        assertThat(states.get(6)).isEqualTo("DONE"); // 2026-11-10
    }

    @Test
    void unarchiveEnforcesOwnershipVersionAndRejectsEndedHabit() throws Exception {
        // Test clock is 2026-11-13 (Friday).
        var ended = habits.create(owner, new HabitViews.Input("Temporário", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        db.update("update habits set created_on='2026-11-01', start_date='2026-11-01', end_date='2026-11-12', archived_on='2026-11-10', version=2 where id=?", ended.id());
        db.update("update habit_schedules set start_date='2026-11-01' where habit_id=?", ended.id());

        String ownerPath = "/api/v1/habits/user/" + owner + "/" + ended.id() + "/unarchive";
        String strangerPath = "/api/v1/habits/user/" + stranger + "/" + ended.id() + "/unarchive";

        // Foreign user (both URLs) -> 404
        mvc.perform(post(ownerPath).with(other).contentType("application/json").content("{\"version\":2}"))
            .andExpect(status().isNotFound());
        mvc.perform(post(strangerPath).with(other).contentType("application/json").content("{\"version\":2}"))
            .andExpect(status().isNotFound());
        // Non-existent habit -> 404
        mvc.perform(post("/api/v1/habits/user/" + owner + "/999999/unarchive").with(token).contentType("application/json").content("{\"version\":0}"))
            .andExpect(status().isNotFound());
        // Stale version -> 409
        mvc.perform(post(ownerPath).with(token).contentType("application/json").content("{\"version\":1}"))
            .andExpect(status().isConflict());
        // Ended habit -> 400 with pt-BR message, archived_on unchanged
        JsonNode error = body(mvc.perform(post(ownerPath).with(token).contentType("application/json").content("{\"version\":2}"))
            .andExpect(status().isBadRequest()).andReturn());
        assertThat(error.path("detail").asText()).isEqualTo("Não é possível desarquivar um hábito cujo prazo já terminou.");
        assertThat(db.queryForObject("select archived_on from habits where id=?", LocalDate.class, ended.id()))
            .isEqualTo(LocalDate.parse("2026-11-10"));
    }

    @Test
    void deleteRemovesActivePausedAndArchivedHabitsAndEnforcesOwnershipAndIfMatch() throws Exception {
        String base = "/api/v1/habits/user/" + owner;
        String createKey = UUID.randomUUID().toString();

        // 1. Active habit created with Idempotency-Key, updated (2 schedules), executed today, and with a future pause
        JsonNode created = body(mvc.perform(post(base).with(token)
            .header("Idempotency-Key", createKey)
            .contentType("application/json")
            .content("{\"name\":\"Ativo\",\"weekdays\":[5,6],\"startDate\":\"2026-11-13\"}"))
            .andExpect(status().isCreated()).andReturn());
        long activeId = created.path("id").asLong();
        habits.update(owner, activeId, new HabitViews.Update(0L, "Ativo v2", List.of(5, 7), null, LocalTime.of(8, 0)));
        habits.execute(owner, activeId, LocalDate.parse("2026-11-13"), new HabitViews.Execution(1L, true));
        habits.pause(owner, activeId, new HabitViews.PauseInput(2L, LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-22")));
        // Current version of activeId is 3

        // 2. Paused habit (paused today)
        var paused = habits.create(owner, new HabitViews.Input("Pausado", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        habits.pause(owner, paused.id(), new HabitViews.PauseInput(0L, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-15")));

        // 3. Archived habit with execution and future pause
        var archived = habits.create(owner, new HabitViews.Input("Arquivado", List.of(5), null, LocalDate.parse("2026-11-13"), null, null));
        habits.execute(owner, archived.id(), LocalDate.parse("2026-11-13"), new HabitViews.Execution(0L, true));
        habits.pause(owner, archived.id(), new HabitViews.PauseInput(1L, LocalDate.parse("2026-11-18"), LocalDate.parse("2026-11-19")));
        habits.archive(owner, archived.id(), 2L);

        // Foreign user -> 404 (both with and without If-Match, on owner URL and stranger URL) and habit remains intact
        mvc.perform(delete(base + "/" + activeId).with(other)).andExpect(status().isNotFound());
        mvc.perform(delete(base + "/" + activeId).with(other).header("If-Match", "\"3\"")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/habits/user/" + stranger + "/" + activeId).with(other).header("If-Match", "\"3\"")).andExpect(status().isNotFound());
        assertThat(db.queryForObject("select count(*) from habits where id=?", Long.class, activeId)).isEqualTo(1L);

        // Non-existent habit -> 404
        mvc.perform(delete(base + "/999999").with(token).header("If-Match", "\"0\"")).andExpect(status().isNotFound());
        // Missing If-Match -> 428
        mvc.perform(delete(base + "/" + activeId).with(token)).andExpect(status().isPreconditionRequired());
        // Malformed If-Match -> 400
        mvc.perform(delete(base + "/" + activeId).with(token).header("If-Match", "3")).andExpect(status().isBadRequest());
        // Stale If-Match -> 409
        mvc.perform(delete(base + "/" + activeId).with(token).header("If-Match", "\"2\"")).andExpect(status().isConflict());

        // Delete active, paused and archived habits -> 204 No Content with empty body
        MvcResult delActive = mvc.perform(delete(base + "/" + activeId).with(token).header("If-Match", "\"3\""))
            .andExpect(status().isNoContent()).andReturn();
        assertThat(delActive.getResponse().getContentAsString()).isEmpty();
        mvc.perform(delete(base + "/" + paused.id()).with(token).header("If-Match", "\"1\""))
            .andExpect(status().isNoContent());
        mvc.perform(delete(base + "/" + archived.id()).with(token).header("If-Match", "\"3\""))
            .andExpect(status().isNoContent());

        // All 4 habit tables have zero rows for every deleted habit
        for (long id : List.of(activeId, paused.id(), archived.id())) {
            assertThat(db.queryForObject("select count(*) from habits where id=?", Long.class, id)).isZero();
            assertThat(db.queryForObject("select count(*) from habit_schedules where habit_id=?", Long.class, id)).isZero();
            assertThat(db.queryForObject("select count(*) from habit_pauses where habit_id=?", Long.class, id)).isZero();
            assertThat(db.queryForObject("select count(*) from habit_executions where habit_id=?", Long.class, id)).isZero();
        }

        // Summary and occurrences no longer include the deleted habits
        JsonNode summary = body(mvc.perform(get(base + "?startDate=2026-11-13&endDate=2026-11-13").with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(summary.path("habits").size()).isZero();
        assertThat(summary.path("completed").asLong()).isZero();
        assertThat(summary.path("expected").asLong()).isZero();

        JsonNode occs = body(mvc.perform(get(base + "/occurrences?startDate=2026-11-13&endDate=2026-11-13").with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(occs.size()).isZero();

        // Replaying the creation Idempotency-Key returns 410 RESOURCE_GONE (receipt preserved, never recreates deleted habit)
        mvc.perform(post(base).with(token)
            .header("Idempotency-Key", createKey)
            .contentType("application/json")
            .content("{\"name\":\"Ativo\",\"weekdays\":[5,6],\"startDate\":\"2026-11-13\"}"))
            .andExpect(status().isGone());
    }

    private static JsonNode findByHabitId(JsonNode array, long habitId) {
        for (JsonNode node : array) {
            if (node.path("habitId").asLong() == habitId) return node;
        }
        throw new AssertionError("Occurrence not found for habitId=" + habitId);
    }

    private static DataSource countingDataSource(DataSource delegate, AtomicInteger counter) {
        return (DataSource) Proxy.newProxyInstance(
            DataSource.class.getClassLoader(),
            new Class<?>[]{DataSource.class},
            (proxy, method, args) -> {
                Object result = method.invoke(delegate, args);
                if ("getConnection".equals(method.getName()) && result instanceof Connection conn) {
                    return Proxy.newProxyInstance(
                        Connection.class.getClassLoader(),
                        new Class<?>[]{Connection.class},
                        (cProxy, cMethod, cArgs) -> {
                            if (cMethod.getName().startsWith("prepareStatement") || "createStatement".equals(cMethod.getName())) {
                                counter.incrementAndGet();
                            }
                            return cMethod.invoke(conn, cArgs);
                        });
                }
                return result;
            });
    }
}
