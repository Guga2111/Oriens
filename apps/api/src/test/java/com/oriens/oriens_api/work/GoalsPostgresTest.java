package com.oriens.oriens_api.work;

import com.oriens.oriens_api.controller.GoalController;
import com.oriens.oriens_api.controller.HabitController;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.service.GoalService;
import com.oriens.oriens_api.service.HabitService;
import com.oriens.oriens_api.service.TaskServiceImpl;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.support.SignedIn;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = WorkApiPostgresTest.App.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.jpa.open-in-view=false",
    "spring.jpa.show-sql=false",
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "spring.jpa.properties.hibernate.jdbc.time_zone=UTC",
    "spring.task.scheduling.enabled=false"
})
@AutoConfigureMockMvc
@Import({GoalController.class, GoalService.class, HabitController.class, HabitService.class})
@PostgresTest
class GoalsPostgresTest {
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean FileStorageProjectService files;
    @MockitoBean TaskServiceImpl legacy;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired EntityManagerFactory emf;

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
        u.setName("Pessoa Metas");
        u.setEmail(UUID.randomUUID() + "@example.invalid");
        u.setPassword("synthetic");
        return users.save(u).getId();
    }

    private JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode createGoal(Long userId, RequestPostProcessor auth, String jsonBody) throws Exception {
        return body(mvc.perform(post("/api/v1/goals/user/" + userId).with(auth)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content(jsonBody))
            .andExpect(status().isCreated())
            .andReturn());
    }

    private JsonNode createMilestone(Long goalId, RequestPostProcessor auth, String jsonBody) throws Exception {
        return body(mvc.perform(post("/api/v1/goals/" + goalId + "/milestones").with(auth)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content(jsonBody))
            .andExpect(status().isCreated())
            .andReturn());
    }

    @Test
    void enforcesOwnershipWith404AcrossAllGoalMilestoneHabitAndTaskLinkEndpoints() throws Exception {
        JsonNode goal = createGoal(owner, token, "{\"title\":\"Engenheiro Júnior\",\"icon\":\"code\",\"category\":\"Carreira\"}");
        long goalId = goal.path("id").asLong();
        JsonNode milestone = createMilestone(goalId, token, "{\"title\":\"Fundamentos\"}");
        long milestoneId = milestone.path("id").asLong();

        // Goal & milestone routes reject foreign user with 404
        mvc.perform(get("/api/v1/goals/user/" + owner + "/tree").with(other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/goals/user/" + owner + "/summary").with(other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/goals/user/" + stranger + "/summary?goalId=" + goalId).with(other)).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/goals/user/" + owner).with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content("{\"title\":\"Alheia\"}")).andExpect(status().isNotFound());
        mvc.perform(patch("/api/v1/goals/" + goalId).with(other).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"title\":\"Hack\"}")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/goals/" + goalId).with(other).header("If-Match", "\"0\""))
            .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/goals/" + goalId + "/milestones").with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content("{\"title\":\"Hack\"}")).andExpect(status().isNotFound());
        mvc.perform(patch("/api/v1/goals/" + goalId + "/milestones/" + milestoneId).with(other).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"title\":\"Hack\"}")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/goals/" + goalId + "/milestones/" + milestoneId).with(other).header("If-Match", "\"0\""))
            .andExpect(status().isNotFound());
        mvc.perform(put("/api/v1/goals/" + goalId + "/milestones/order").with(other).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"milestoneIds\":[" + milestoneId + "]}")).andExpect(status().isNotFound());

        // Habit link IDs belonging to another user -> 404
        mvc.perform(post("/api/v1/habits/user/" + stranger).with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Invasor\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + "}"))
            .andExpect(status().isNotFound());

        JsonNode strangerGoal = createGoal(stranger, other, "{\"title\":\"Meta alheia\"}");
        long strangerGoalId = strangerGoal.path("id").asLong();
        mvc.perform(post("/api/v1/habits/user/" + stranger).with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Invasor Marco\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":"
                + strangerGoalId + ",\"milestoneId\":" + milestoneId + "}"))
            .andExpect(status().isNotFound());

        // Task link IDs belonging to another user -> 404 on create and patch
        mvc.perform(post("/api/v1/task/user/" + stranger).with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Tarefa invasora\",\"milestoneId\":" + milestoneId + "}"))
            .andExpect(status().isNotFound());

        JsonNode strangerTask = body(mvc.perform(post("/api/v1/task/user/" + stranger).with(other)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Tarefa do estranho\"}")).andExpect(status().isCreated()).andReturn()).path("task");
        mvc.perform(patch("/api/v1/task/" + strangerTask.path("id").asLong()).with(other)
            .header("If-Match", "\"0\"")
            .contentType("application/json")
            .content("{\"version\":0,\"milestoneId\":" + milestoneId + "}"))
            .andExpect(status().isNotFound());
    }

    @Test
    void validatesIconCategoryDatesOutOfGoalRangeAndCompositeHabitConstraints() throws Exception {
        // Invalid icon -> 400
        mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Meta\",\"icon\":\"evil-svg\"}"))
            .andExpect(status().isBadRequest());

        // Category > 60 chars -> 400
        String longCat = "a".repeat(61);
        mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Meta\",\"category\":\"" + longCat + "\"}"))
            .andExpect(status().isBadRequest());

        // startDate > dueDate -> 400
        mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Meta\",\"startDate\":\"2026-12-10\",\"dueDate\":\"2026-12-01\"}"))
            .andExpect(status().isBadRequest());

        // Valid goal with dates and trimmed category
        JsonNode goalA = createGoal(owner, token,
            "{\"title\":\"Meta A\",\"category\":\"  Carreira  \",\"icon\":\"rocket\",\"startDate\":\"2026-11-01\",\"dueDate\":\"2026-11-30\"}");
        long goalAId = goalA.path("id").asLong();
        assertThat(goalA.path("category").asText()).isEqualTo("Carreira");
        assertThat(goalA.path("icon").asText()).isEqualTo("rocket");

        JsonNode goalB = createGoal(owner, token, "{\"title\":\"Meta B\"}");
        long goalBId = goalB.path("id").asLong();

        // Milestone with invalid dates -> 400
        mvc.perform(post("/api/v1/goals/" + goalAId + "/milestones").with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Marco Inválido\",\"startDate\":\"2026-11-20\",\"dueDate\":\"2026-11-10\"}"))
            .andExpect(status().isBadRequest());

        // Milestone outside goal range is allowed and flagged outOfGoalRange = true
        JsonNode outMilestone = createMilestone(goalAId, token,
            "{\"title\":\"Marco Fora\",\"startDate\":\"2026-12-05\",\"dueDate\":\"2026-12-15\"}");
        assertThat(outMilestone.path("outOfGoalRange").asBoolean()).isTrue();
        long milestoneAId = outMilestone.path("id").asLong();

        JsonNode milestoneB = createMilestone(goalBId, token, "{\"title\":\"Marco B\"}");
        long milestoneBId = milestoneB.path("id").asLong();

        // Habit with milestoneId but null goalId -> 400
        mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Sem meta\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"milestoneId\":" + milestoneAId + "}"))
            .andExpect(status().isBadRequest());

        // Habit with goalA + milestoneB (different goal) -> 400
        mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Cruzado\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalAId + ",\"milestoneId\":" + milestoneBId + "}"))
            .andExpect(status().isBadRequest());

        // Database composite FK & CHECK reject cross-goal milestone or milestone without goal directly
        assertThatThrownBy(() -> db.update(
            "insert into habits(user_id,name,created_on,start_date,goal_id,milestone_id) values(?,'DB Cross','2026-11-13','2026-11-13',?,?)",
            owner, goalAId, milestoneBId
        )).isInstanceOf(DataIntegrityViolationException.class);

        assertThatThrownBy(() -> db.update(
            "insert into habits(user_id,name,created_on,start_date,goal_id,milestone_id) values(?,'DB Orphan','2026-11-13','2026-11-13',null,?)",
            owner, milestoneAId
        )).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesIfMatchVersionControlIdempotencyReplayAndLegacyHashCompatibility() throws Exception {
        // Idempotent goal creation
        String goalKey = UUID.randomUUID().toString();
        String goalPayload = "{\"title\":\"Aprender Go\",\"icon\":\"code\"}";
        JsonNode createdGoal = body(mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", goalKey)
            .contentType("application/json").content(goalPayload))
            .andExpect(status().isCreated())
            .andExpect(header().string("ETag", "\"0\""))
            .andReturn());
        long goalId = createdGoal.path("id").asLong();

        // Replay returns same goal ID
        JsonNode replayedGoal = body(mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", goalKey)
            .contentType("application/json").content(goalPayload))
            .andExpect(status().isCreated())
            .andReturn());
        assertThat(replayedGoal.path("id").asLong()).isEqualTo(goalId);

        // Same key with different payload -> 409 IDEMPOTENCY_CONFLICT
        mvc.perform(post("/api/v1/goals/user/" + owner).with(token)
            .header("Idempotency-Key", goalKey)
            .contentType("application/json").content("{\"title\":\"Outro título\"}"))
            .andExpect(status().isConflict());

        // PATCH without If-Match -> 428; stale If-Match -> 409; current If-Match -> 200 with ETag "1"
        mvc.perform(patch("/api/v1/goals/" + goalId).with(token)
            .contentType("application/json").content("{\"title\":\"Aprender Go 2\"}"))
            .andExpect(status().isPreconditionRequired());
        mvc.perform(patch("/api/v1/goals/" + goalId).with(token).header("If-Match", "\"9\"")
            .contentType("application/json").content("{\"title\":\"Aprender Go 2\"}"))
            .andExpect(status().isConflict());
        JsonNode patchedGoal = body(mvc.perform(patch("/api/v1/goals/" + goalId).with(token).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"title\":\"Aprender Go 2\",\"status\":\"ON_DOING\"}"))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"1\""))
            .andReturn());
        assertThat(patchedGoal.path("version").asLong()).isEqualTo(1L);

        // Idempotent milestone creation
        String mKey = UUID.randomUUID().toString();
        String mPayload = "{\"title\":\"Sintaxe\"}";
        JsonNode createdM = body(mvc.perform(post("/api/v1/goals/" + goalId + "/milestones").with(token)
            .header("Idempotency-Key", mKey)
            .contentType("application/json").content(mPayload))
            .andExpect(status().isCreated())
            .andExpect(header().string("ETag", "\"0\""))
            .andReturn());
        long mId = createdM.path("id").asLong();
        JsonNode replayedM = body(mvc.perform(post("/api/v1/goals/" + goalId + "/milestones").with(token)
            .header("Idempotency-Key", mKey)
            .contentType("application/json").content(mPayload))
            .andExpect(status().isCreated())
            .andReturn());
        assertThat(replayedM.path("id").asLong()).isEqualTo(mId);

        // PATCH milestone stale If-Match -> 409; valid -> 200 with ETag "1"
        mvc.perform(patch("/api/v1/goals/" + goalId + "/milestones/" + mId).with(token).header("If-Match", "\"5\"")
            .contentType("application/json").content("{\"status\":\"ON_DOING\"}"))
            .andExpect(status().isConflict());
        mvc.perform(patch("/api/v1/goals/" + goalId + "/milestones/" + mId).with(token).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"status\":\"ON_DOING\"}"))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"1\""));

        // Verify pre-V20 habit creation receipt hash compatibility (goalId & milestoneId omitted/null)
        String habitKey = UUID.randomUUID().toString();
        mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", habitKey)
            .contentType("application/json")
            .content("{\"name\":\"Meditar\",\"weekdays\":[5,1],\"startDate\":\"2026-11-13\"}"))
            .andExpect(status().isCreated());
        String expectedHabitHash = sha256("{\"endDate\":null,\"name\":\"Meditar\",\"startDate\":\"2026-11-13\",\"weekdays\":[1,5]}");
        String actualHabitHash = db.queryForObject(
            "select payload_sha256 from creation_receipts where user_id=? and operation='habit:create' and idempotency_key=?::uuid",
            String.class, owner, habitKey);
        assertThat(actualHabitHash).isEqualTo(expectedHabitHash);

        // Verify pre-V20 task creation receipt hash compatibility (milestoneId omitted/null)
        String taskKey = UUID.randomUUID().toString();
        JsonNode firstTask = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", taskKey)
            .contentType("application/json")
            .content("{\"title\":\"Estudar\"}"))
            .andExpect(status().isCreated()).andReturn());
        JsonNode replayedTask = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", taskKey)
            .contentType("application/json")
            .content("{\"title\":\"Estudar\",\"milestoneId\":null}"))
            .andExpect(status().isCreated()).andReturn());
        assertThat(replayedTask.at("/task/id").asLong()).isEqualTo(firstTask.at("/task/id").asLong());
    }

    @Test
    void deletingMilestoneAndGoalDetachesHabitsAndTasksWithoutDeletingThem() throws Exception {
        JsonNode goal = createGoal(owner, token, "{\"title\":\"Meta D8\"}");
        long goalId = goal.path("id").asLong();
        JsonNode m1 = createMilestone(goalId, token, "{\"title\":\"Marco 1\"}");
        JsonNode m2 = createMilestone(goalId, token, "{\"title\":\"Marco 2\"}");
        long m1Id = m1.path("id").asLong();
        long m2Id = m2.path("id").asLong();

        // Habit linked to m1, habit linked directly to goal, task linked to m1, task linked to m2
        JsonNode hMilestone = body(mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Hábito Marco\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + ",\"milestoneId\":" + m1Id + "}"))
            .andExpect(status().isCreated()).andReturn());
        long hMilestoneId = hMilestone.path("id").asLong();
        assertThat(hMilestone.at("/goal/id").asLong()).isEqualTo(goalId);
        assertThat(hMilestone.at("/milestone/id").asLong()).isEqualTo(m1Id);

        JsonNode hDirect = body(mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Hábito Direto\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + "}"))
            .andExpect(status().isCreated()).andReturn());
        long hDirectId = hDirect.path("id").asLong();

        JsonNode t1 = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Tarefa 1\",\"milestoneId\":" + m1Id + "}"))
            .andExpect(status().isCreated()).andReturn()).path("task");
        long t1Id = t1.path("id").asLong();
        assertThat(t1.path("milestoneId").asLong()).isEqualTo(m1Id);

        JsonNode t2 = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Tarefa 2\",\"milestoneId\":" + m2Id + "}"))
            .andExpect(status().isCreated()).andReturn()).path("task");
        long t2Id = t2.path("id").asLong();

        // Delete m1 -> detaches hMilestone.milestone_id (keeps goal_id!) and t1.milestone_id
        JsonNode mDel = body(mvc.perform(delete("/api/v1/goals/" + goalId + "/milestones/" + m1Id).with(token)
            .header("If-Match", "\"0\""))
            .andExpect(status().isOk()).andReturn());
        assertThat(mDel.path("detachedHabitsCount").asLong()).isEqualTo(1L);
        assertThat(mDel.path("detachedTasksCount").asLong()).isEqualTo(1L);

        assertThat(db.queryForObject("select goal_id from habits where id=?", Long.class, hMilestoneId)).isEqualTo(goalId);
        assertThat(db.queryForObject("select milestone_id from habits where id=?", Long.class, hMilestoneId)).isNull();
        assertThat(db.queryForObject("select milestone_id from tasks where id=?", Long.class, t1Id)).isNull();

        // Delete goal -> detaches both habits (goal_id = null) and t2 (milestone_id = null), deletes m2 and goal
        JsonNode gDel = body(mvc.perform(delete("/api/v1/goals/" + goalId).with(token)
            .header("If-Match", "\"0\""))
            .andExpect(status().isOk()).andReturn());
        assertThat(gDel.path("deletedMilestonesCount").asLong()).isEqualTo(1L);
        assertThat(gDel.path("detachedHabitsCount").asLong()).isEqualTo(2L);
        assertThat(gDel.path("detachedTasksCount").asLong()).isEqualTo(1L);

        // Both habits and both tasks still exist!
        assertThat(db.queryForObject("select count(*) from habits where id in (?,?)", Long.class, hMilestoneId, hDirectId)).isEqualTo(2L);
        assertThat(db.queryForObject("select goal_id from habits where id=?", Long.class, hMilestoneId)).isNull();
        assertThat(db.queryForObject("select goal_id from habits where id=?", Long.class, hDirectId)).isNull();
        assertThat(db.queryForObject("select count(*) from tasks where id in (?,?)", Long.class, t1Id, t2Id)).isEqualTo(2L);
        assertThat(db.queryForObject("select milestone_id from tasks where id=?", Long.class, t2Id)).isNull();
    }

    @Test
    void computesProgressConsistencyAttentionOrderingAndExposesGoalLinksInHabits() throws Exception {
        // Test clock in WorkApiPostgresTest.App is 2026-11-13 (Friday, America/Recife).
        // Spec synthetic example: Goal "Engenheiro Júnior" with 3 milestones (1 CONCLUDED, 1 ON_DOING, 1 PENDING) -> 1/3
        JsonNode goal = createGoal(owner, token,
            "{\"title\":\"Engenheiro Júnior\",\"status\":\"ON_DOING\",\"icon\":\"code\",\"startDate\":\"2026-10-01\",\"dueDate\":\"2026-11-10\"}");
        long goalId = goal.path("id").asLong();
        JsonNode m1 = createMilestone(goalId, token, "{\"title\":\"01 Fundamentos\",\"status\":\"CONCLUDED\"}");
        JsonNode m2 = createMilestone(goalId, token, "{\"title\":\"02 Avançados\",\"status\":\"ON_DOING\",\"dueDate\":\"2026-11-12\"}");
        JsonNode m3 = createMilestone(goalId, token, "{\"title\":\"03 Projetos\",\"status\":\"PENDING\"}");
        long m1Id = m1.path("id").asLong();
        long m2Id = m2.path("id").asLong();
        long m3Id = m3.path("id").asLong();

        // In m2: 3 CONCLUDED, 1 PENDING, 1 CANCELLED -> completedTasks=3, nonCancelledTasks=4 (status stays ON_DOING!)
        for (int i = 1; i <= 3; i++) {
            JsonNode t = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content("{\"title\":\"Concluída " + i + "\",\"milestoneId\":" + m2Id + "}"))
                .andExpect(status().isCreated()).andReturn()).path("task");
            mvc.perform(patch("/api/v1/task/" + t.path("id").asLong()).with(token).header("If-Match", "\"0\"")
                .contentType("application/json").content("{\"version\":0,\"status\":\"CONCLUDED\"}"))
                .andExpect(status().isOk());
        }
        mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Em andamento\",\"milestoneId\":" + m2Id + "}"))
            .andExpect(status().isCreated());
        JsonNode cancelledTask = body(mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"title\":\"Cancelada\",\"milestoneId\":" + m2Id + "}"))
            .andExpect(status().isCreated()).andReturn()).path("task");
        mvc.perform(patch("/api/v1/task/" + cancelledTask.path("id").asLong()).with(token).header("If-Match", "\"0\"")
            .contentType("application/json").content("{\"version\":0,\"status\":\"CANCELLED\"}"))
            .andExpect(status().isOk());

        // Habit "Estudar SQL" (Wed=3, Sun=7) linked to goalId + m2Id; backdate 28 days (2026-10-17..2026-11-13)
        // Scheduled Wed/Sun in [2026-10-17..2026-11-13]:
        // Sun 10/18, Wed 10/21, Sun 10/25, Wed 10/28, Sun 11/01, Wed 11/04, Sun 11/08, Wed 11/11 -> 8 expected!
        // Mark 6 done, miss 11/08 and 11/11 -> 6/8 = 0.75 consistency, 2 MISSED in last 7 days!
        JsonNode habit = body(mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Estudar SQL\",\"weekdays\":[3,7],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + ",\"milestoneId\":" + m2Id + "}"))
            .andExpect(status().isCreated()).andReturn());
        long habitId = habit.path("id").asLong();
        db.update("update habits set created_on='2026-10-17', start_date='2026-10-17' where id=?", habitId);
        db.update("update habit_schedules set start_date='2026-10-17' where habit_id=?", habitId);
        for (String day : List.of("2026-10-18", "2026-10-21", "2026-10-25", "2026-10-28", "2026-11-01", "2026-11-04")) {
            db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,?::date)", habitId, owner, day);
        }

        // Check /tree
        JsonNode tree = body(mvc.perform(get("/api/v1/goals/user/" + owner + "/tree?windowDays=28").with(token))
            .andExpect(status().isOk()).andReturn());
        JsonNode gNode = tree.path("goals").get(0);
        assertThat(gNode.path("completedMilestones").asLong()).isEqualTo(1L);
        assertThat(gNode.path("nonCancelledMilestones").asLong()).isEqualTo(3L);
        assertThat(gNode.path("consistencyCompleted").asLong()).isEqualTo(6L);
        assertThat(gNode.path("consistencyExpected").asLong()).isEqualTo(8L);
        assertThat(gNode.path("consistencyRate").asDouble()).isEqualTo(0.75);
        assertThat(gNode.path("linkedHabitsCount").asLong()).isEqualTo(1L);
        assertThat(gNode.path("linkedTasksCount").asLong()).isEqualTo(5L);

        JsonNode m2Node = gNode.path("milestones").get(1);
        assertThat(m2Node.path("status").asText()).isEqualTo("ON_DOING");
        assertThat(m2Node.path("completedTasks").asLong()).isEqualTo(3L);
        assertThat(m2Node.path("nonCancelledTasks").asLong()).isEqualTo(4L);
        assertThat(m2Node.path("habits").size()).isEqualTo(1);
        assertThat(m2Node.path("habits").get(0).path("completed").asLong()).isEqualTo(6L);
        assertThat(m2Node.path("habits").get(0).path("expected").asLong()).isEqualTo(8L);

        // Check /summary (attention: GOAL_OVERDUE, MILESTONE_OVERDUE, HABIT_MISSED)
        JsonNode summary = body(mvc.perform(get("/api/v1/goals/user/" + owner + "/summary?windowDays=28&attentionDays=7&goalId=" + goalId).with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(summary.at("/weeklyPulse/activeGoals").asLong()).isEqualTo(1L);
        assertThat(summary.at("/weeklyPulse/inProgressMilestones").asLong()).isEqualTo(1L);
        assertThat(summary.at("/weeklyPulse/concludedMilestones").asLong()).isEqualTo(1L);
        assertThat(summary.path("consistency").size()).isEqualTo(1);
        assertThat(summary.at("/consistency/0/rate").asDouble()).isEqualTo(0.75);
        List<String> kinds = new java.util.ArrayList<>();
        summary.path("attention").forEach(a -> kinds.add(a.path("kind").asText()));
        assertThat(kinds).containsExactlyInAnyOrder("GOAL_OVERDUE", "MILESTONE_OVERDUE", "HABIT_MISSED");

        // Check Habit summary & occurrences include goal and milestone links
        JsonNode habitSummary = body(mvc.perform(get("/api/v1/habits/user/" + owner + "?startDate=2026-11-11&endDate=2026-11-13").with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(habitSummary.at("/habits/0/goal/title").asText()).isEqualTo("Engenheiro Júnior");
        assertThat(habitSummary.at("/habits/0/milestone/title").asText()).isEqualTo("02 Avançados");

        JsonNode occurrences = body(mvc.perform(get("/api/v1/habits/user/" + owner + "/occurrences?startDate=2026-11-11&endDate=2026-11-11").with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(occurrences.at("/0/goal/id").asLong()).isEqualTo(goalId);
        assertThat(occurrences.at("/0/milestone/id").asLong()).isEqualTo(m2Id);

        // Reorder milestones
        JsonNode reordered = body(mvc.perform(put("/api/v1/goals/" + goalId + "/milestones/order").with(token)
            .header("If-Match", "\"0\"")
            .contentType("application/json")
            .content("{\"milestoneIds\":[" + m3Id + "," + m1Id + "," + m2Id + "]}"))
            .andExpect(status().isOk())
            .andExpect(header().string("ETag", "\"1\""))
            .andReturn());
        assertThat(reordered.get(0).path("id").asLong()).isEqualTo(m3Id);
        assertThat(reordered.get(1).path("id").asLong()).isEqualTo(m1Id);
        assertThat(reordered.get(2).path("id").asLong()).isEqualTo(m2Id);
    }

    @Test
    void treeAndSummaryUseConstantBatchQueriesWithoutNPlusOne() throws Exception {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.setStatisticsEnabled(true);

        // Seed 1 goal with 1 milestone, 1 task, 1 habit
        seedGoalBundle(1);
        stats.clear();
        mvc.perform(get("/api/v1/goals/user/" + owner + "/tree").with(token)).andExpect(status().isOk());
        long treeQueriesForOne = stats.getPrepareStatementCount();

        stats.clear();
        mvc.perform(get("/api/v1/goals/user/" + owner + "/summary").with(token)).andExpect(status().isOk());
        long summaryQueriesForOne = stats.getPrepareStatementCount();

        // Seed 6 more goals (total 7 goals, 14 milestones, 14 tasks, 7 habits)
        for (int i = 2; i <= 7; i++) seedGoalBundle(i);

        stats.clear();
        mvc.perform(get("/api/v1/goals/user/" + owner + "/tree").with(token)).andExpect(status().isOk());
        long treeQueriesForSeven = stats.getPrepareStatementCount();

        stats.clear();
        mvc.perform(get("/api/v1/goals/user/" + owner + "/summary").with(token)).andExpect(status().isOk());
        long summaryQueriesForSeven = stats.getPrepareStatementCount();

        assertThat(treeQueriesForSeven).isEqualTo(treeQueriesForOne);
        assertThat(summaryQueriesForSeven).isEqualTo(summaryQueriesForOne);
    }

    @Test
    void deletingHabitLinkedToGoalAndMilestoneKeepsGoalAndMilestoneIntactAndRecalculatesSummary() throws Exception {
        JsonNode goal = createGoal(owner, token, "{\"title\":\"Aprender Java\",\"status\":\"ON_DOING\"}");
        long goalId = goal.path("id").asLong();
        JsonNode milestone = createMilestone(goalId, token, "{\"title\":\"Spring Boot\"}");
        long milestoneId = milestone.path("id").asLong();

        // Two linked habits: one will be deleted (with execution + pause), one stays
        JsonNode toDelete = body(mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Praticar SQL\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + ",\"milestoneId\":" + milestoneId + "}"))
            .andExpect(status().isCreated()).andReturn());
        long deleteId = toDelete.path("id").asLong();
        mvc.perform(put("/api/v1/habits/user/" + owner + "/" + deleteId + "/executions/2026-11-13").with(token)
            .contentType("application/json").content("{\"version\":0,\"completed\":true}"))
            .andExpect(status().isOk());
        mvc.perform(post("/api/v1/habits/user/" + owner + "/" + deleteId + "/pauses").with(token)
            .contentType("application/json").content("{\"version\":1,\"startDate\":\"2026-11-20\",\"endDate\":\"2026-11-21\"}"))
            .andExpect(status().isOk());

        JsonNode survivor = body(mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"Ler docs\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + goalId + ",\"milestoneId\":" + milestoneId + "}"))
            .andExpect(status().isCreated()).andReturn());
        long survivorId = survivor.path("id").asLong();

        // Before deletion: 2 habits linked, 1/2 done (50%)
        JsonNode summaryBefore = body(mvc.perform(get("/api/v1/goals/user/" + owner + "/summary?goalId=" + goalId).with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(summaryBefore.at("/consistency/0/completed").asLong()).isEqualTo(1L);
        assertThat(summaryBefore.at("/consistency/0/expected").asLong()).isEqualTo(2L);

        // Delete the executed habit -> 204
        mvc.perform(delete("/api/v1/habits/user/" + owner + "/" + deleteId).with(token).header("If-Match", "\"2\""))
            .andExpect(status().isNoContent());

        // Goal and milestone remain intact; only survivor habit appears and consistency recalculates to 0/1
        JsonNode treeAfter = body(mvc.perform(get("/api/v1/goals/user/" + owner + "/tree").with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(treeAfter.path("goals").size()).isEqualTo(1);
        assertThat(treeAfter.at("/goals/0/id").asLong()).isEqualTo(goalId);
        assertThat(treeAfter.at("/goals/0/milestones/0/id").asLong()).isEqualTo(milestoneId);
        assertThat(treeAfter.at("/goals/0/milestones/0/habits").size()).isEqualTo(1);
        assertThat(treeAfter.at("/goals/0/milestones/0/habits/0/id").asLong()).isEqualTo(survivorId);

        JsonNode summaryAfter = body(mvc.perform(get("/api/v1/goals/user/" + owner + "/summary?goalId=" + goalId).with(token))
            .andExpect(status().isOk()).andReturn());
        assertThat(summaryAfter.at("/consistency/0/completed").asLong()).isZero();
        assertThat(summaryAfter.at("/consistency/0/expected").asLong()).isEqualTo(1L);
    }

    private void seedGoalBundle(int index) throws Exception {
        JsonNode g = createGoal(owner, token, "{\"title\":\"Meta " + index + "\",\"status\":\"ON_DOING\"}");
        long gId = g.path("id").asLong();
        JsonNode m1 = createMilestone(gId, token, "{\"title\":\"M1-" + index + "\"}");
        JsonNode m2 = createMilestone(gId, token, "{\"title\":\"M2-" + index + "\"}");
        long m1Id = m1.path("id").asLong();
        long m2Id = m2.path("id").asLong();
        mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content("{\"title\":\"T1-" + index + "\",\"milestoneId\":" + m1Id + "}"))
            .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/task/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content("{\"title\":\"T2-" + index + "\",\"milestoneId\":" + m2Id + "}"))
            .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/habits/user/" + owner).with(token)
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json")
            .content("{\"name\":\"H-" + index + "\",\"weekdays\":[5],\"startDate\":\"2026-11-13\",\"goalId\":" + gId + ",\"milestoneId\":" + m1Id + "}"))
            .andExpect(status().isCreated());
    }

    private static String sha256(String value) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    }
}
