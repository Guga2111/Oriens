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
import java.sql.Connection;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
        String base = "/habits/user/" + owner + "/occurrences";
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
        var fixed = habits.create(owner, new HabitViews.Input("Ler", List.of(5, 6), null, LocalDate.parse("2026-11-13"), null));
        var weekly = habits.create(owner, new HabitViews.Input("Treinar", null, 5, LocalDate.parse("2026-11-13"), null));
        var paused = habits.create(owner, new HabitViews.Input("Meditar", List.of(5), null, LocalDate.parse("2026-11-13"), null));
        habits.pause(owner, paused.id(), new HabitViews.PauseInput(0L, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-13")));
        var archived = habits.create(owner, new HabitViews.Input("Arquivado", List.of(5, 6), null, LocalDate.parse("2026-11-13"), null));
        habits.archive(owner, archived.id(), 0L); // archived_on = 2026-11-14 -> outside from 2026-11-14

        // Backdate weekly habit to Wednesday 2026-11-11 (5 flexible days in week -> prorated quota = 4)
        db.update("update habits set created_on='2026-11-11', start_date='2026-11-11' where id=?", weekly.id());
        db.update("update habit_schedules set start_date='2026-11-11' where habit_id=?", weekly.id());
        habits.execute(owner, weekly.id(), LocalDate.parse("2026-11-11"), new HabitViews.Execution(0L, true));

        // Today (2026-11-13): fixed PENDING, weekly PENDING (1 of 4), archived PENDING (still active today), paused omitted
        JsonNode todayOccurrences = body(mvc.perform(get("/habits/user/" + owner + "/occurrences?startDate=2026-11-13&endDate=2026-11-13")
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
        JsonNode thuOccurrences = body(mvc.perform(get("/habits/user/" + owner + "/occurrences?startDate=2026-11-12&endDate=2026-11-12")
            .with(token)).andExpect(status().isOk()).andReturn());
        assertThat(thuOccurrences.size()).isEqualTo(1);
        assertThat(thuOccurrences.get(0).path("habitId").asLong()).isEqualTo(weekly.id());
        assertThat(thuOccurrences.get(0).path("state").asText()).isEqualTo("OPTIONAL");
        assertThat(thuOccurrences.get(0).path("weeklyTarget").asInt()).isEqualTo(4);
        assertThat(thuOccurrences.get(0).path("weekDone").asInt()).isEqualTo(1);

        // Future Saturday 2026-11-14: fixed is UPCOMING, weekly is omitted, archived is omitted
        JsonNode futureOccurrences = body(mvc.perform(get("/habits/user/" + owner + "/occurrences?startDate=2026-11-14&endDate=2026-11-14")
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

        habits.create(owner, new HabitViews.Input("Hábito 1", List.of(5), null, LocalDate.parse("2026-11-13"), null));
        statements.set(0);
        var oneHabit = countedService.occurrences(owner, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-13"));
        int queriesForOne = statements.get();
        assertThat(oneHabit).hasSize(1);
        assertThat(queriesForOne).isEqualTo(4);

        for (int i = 2; i <= 15; i++) {
            habits.create(owner, new HabitViews.Input("Hábito " + i, List.of(5), null, LocalDate.parse("2026-11-13"), null));
        }
        statements.set(0);
        var fifteenHabits = countedService.occurrences(owner, LocalDate.parse("2026-11-13"), LocalDate.parse("2026-11-19"));
        int queriesForFifteen = statements.get();
        assertThat(fifteenHabits).hasSize(15);
        assertThat(queriesForFifteen).isEqualTo(queriesForOne);
    }

    @Test
    void executeToggleIsIdempotentHandlesVersionConflictAndUsesForNoKeyUpdateLock() throws Exception {
        var habit = habits.create(owner, new HabitViews.Input("Alongar", List.of(5), null, LocalDate.parse("2026-11-13"), null));
        String execPath = "/habits/user/" + owner + "/" + habit.id() + "/executions/2026-11-13";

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
