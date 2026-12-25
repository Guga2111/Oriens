package com.oriens.oriens_api.work;

import static com.oriens.oriens_api.support.SignedIn.csrf;
import com.oriens.oriens_api.support.SignedIn;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import com.oriens.oriens_api.support.PostgresTest;
import tools.jackson.databind.*;
import com.oriens.oriens_api.controller.*;
import com.oriens.oriens_api.entity.*;
import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.Status;
import com.oriens.oriens_api.repository.*;
import com.oriens.oriens_api.security.*;
import com.oriens.oriens_api.security.manager.CustomAuthManager;
import com.oriens.oriens_api.service.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.*;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Supplier;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Real security chain, MVC binding, principal lookup, transaction services and baseline PostgreSQL. */
@SpringBootTest(classes=WorkApiPostgresTest.App.class, webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz", "spring.jpa.hibernate.ddl-auto=validate", "spring.jpa.open-in-view=false", "spring.jpa.show-sql=false",
    "spring.jpa.properties.hibernate.jdbc.time_zone=UTC", "spring.task.scheduling.enabled=false"
})
@AutoConfigureMockMvc
@PostgresTest
class WorkApiPostgresTest {
    @org.junit.jupiter.api.io.TempDir static java.nio.file.Path attachmentDirectory;
    @org.springframework.test.context.DynamicPropertySource
    static void attachmentStorage(org.springframework.test.context.DynamicPropertyRegistry properties) {
        properties.add("file.upload-task-dir", () -> attachmentDirectory.toString());
    }
    @Configuration(proxyBeanMethods=false) @org.springframework.boot.test.context.TestComponent @EnableAutoConfiguration
    @EntityScan(basePackageClasses=Project.class)
    @EnableJpaRepositories(basePackageClasses=ProjectRepository.class)
    @Import({UserController.class, UserServiceImpl.class, AccountDeletion.class, PictureDeletions.class, CustomAuthManager.class, ProjectController.class, PublicImageUrls.class, TaskController.class, StatisticsController.class, WorkExceptionHandler.class,
        WorkRequestBodyAdvice.class, WorkOwner.class, WorkReadService.class, WorkCreationService.class,
        TaskDescriptionCodec.class, TaskAttachmentService.class, TaskAttachmentController.class,
        TaskLabelController.class, TaskLabelService.class, ProjectWorkService.class, ProjectActivityService.class, StatisticsService.class, StatisticsReadService.class, FinancialStatisticsService.class, TaskReminderService.class, NotificationServiceImpl.class, SecurityConfig.class,
        com.oriens.oriens_api.auth.SessionConfiguration.class, com.oriens.oriens_api.auth.AuthController.class})
    static class App {
        @Bean org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder passwordEncoder() {
            return new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
        }
        @Bean Clock clock() { return Clock.fixed(Instant.parse("2026-11-14T02:30:00Z"), ZoneOffset.UTC); }
    }
    @MockitoBean FileStorageService profileFiles;
    @MockitoBean TaskServiceImpl legacy;
    @Autowired StatisticsService statistics;
    @Autowired TaskReminderService reminders;
    @Autowired NotificationServiceImpl notificationService;
    @Autowired NotificationRepository notifications;
    @MockitoBean FileStorageProjectService files;
    @org.springframework.boot.test.web.server.LocalServerPort int httpPort;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired org.springframework.jdbc.core.JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired ProjectRepository projects;
    @Autowired TaskRepository tasks;
    @Autowired ProjectColumnRepository columns;
    @Autowired CreationReceiptRepository receipts;
    @Autowired WorkCreationService creation;
    @Autowired PlatformTransactionManager manager;
    @Autowired EntityManager em;
    Long owner, stranger;
    RequestPostProcessor token, other;
    <T> T tx(Supplier<T> action) { return new TransactionTemplate(manager).execute(status -> action.get()); }
    @BeforeEach void fixtures() {
        User a = user(), b = user(); owner = a.getId(); stranger = b.getId(); token = jwt(a); other = jwt(b);
    }
    User user() {
        User u = new User(); u.setName("Pessoa"); u.setEmail(UUID.randomUUID()+"@example.invalid"); u.setPassword("synthetic");
        return users.save(u);
    }
    RequestPostProcessor jwt(User u) {
        return SignedIn.as(u.getEmail(), "ADMIN");
    }
    /** A real cookie login of the owner over HTTP, for browser proofs that run outside this JVM. */
    com.oriens.oriens_api.support.HttpLogin ownerOverHttp() throws Exception {
        User user = users.findById(owner).orElseThrow();
        user.setPassword(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("synthetic-password"));
        users.save(user);
        return com.oriens.oriens_api.support.HttpLogin.signIn(java.net.http.HttpClient.newHttpClient(), "http://127.0.0.1:"+httpPort, user.getEmail(), "synthetic-password");
    }
    JsonNode body(MvcResult result) throws Exception { return json.readTree(result.getResponse().getContentAsString()); }
    MvcResult send(String method, String url, String value, String key, RequestPostProcessor who, int expected) throws Exception {
        var request = switch(method) { case "POST" -> post(url); case "PATCH" -> patch(url); case "PUT" -> put(url); default -> throw new IllegalArgumentException(); };
        request.with(who).contentType("application/json").content(value);
        if (key != null) request.header("Idempotency-Key", key);
        return mvc.perform(request).andExpect(status().is(expected)).andReturn();
    }
    JsonNode project(String mode) throws Exception {
        return body(send("POST", "/api/v1/project/user/"+owner, "{\"title\":\"Site pessoal\",\"mode\":\""+mode+"\"}", UUID.randomUUID().toString(), token,201));
    }
    JsonNode project(long id) throws Exception {
        return body(mvc.perform(get("/api/v1/project/"+id).with(token)).andExpect(status().isOk()).andReturn());
    }
    private JsonNode projectActivity(long id, int page, int size) throws Exception {
        return body(mvc.perform(get("/api/v1/project/"+id+"/activity").with(token)
            .param("page", String.valueOf(page)).param("size", String.valueOf(size)))
            .andExpect(status().isOk()).andReturn());
    }

    @Test void projectDescriptionPersistsRichContentAndLogsOnlyCommittedChanges() throws Exception {
        String key = UUID.randomUUID().toString();
        String create = json.createObjectNode().put("title", "Panorama").put("mode", "DEVELOPMENT")
            .put("description", "Texto anterior.\n\nSegundo parágrafo.").toString();
        JsonNode created = body(send("POST", "/api/v1/project/user/"+owner, create, key, token, 201));
        send("POST", "/api/v1/project/user/"+owner, create, key, token, 201);
        long id = created.path("id").asLong(), version = created.path("version").asLong();
        assertThat(created.path("description").asString()).contains("Segundo parágrafo.");
        assertThat(created.has("descriptionDoc")).isFalse();

        String document = """
            {"schemaVersion":1,"content":{"type":"doc","content":[
              {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Escopo"}]},
              {"type":"paragraph","content":[{"type":"text","text":"Manter o conteúdo em blocos"}]}
            ]}}
            """;
        String patch = "{\"version\":"+version+",\"descriptionDoc\":"+document+"}";
        send("PATCH", "/api/v1/project/"+id, patch, null, other, 404);
        JsonNode saved = body(send("PATCH", "/api/v1/project/"+id, patch, null, token, 200));
        long nextVersion = saved.path("version").asLong();
        assertThat(nextVersion).isGreaterThan(version);
        assertThat(saved.path("description").asString()).contains("## Escopo");
        assertThat(project(id).path("descriptionDoc").path("content").path("content").get(0).path("type").asString())
            .isEqualTo("heading");
        send("PATCH", "/api/v1/project/"+id, patch, null, token, 409);
        send("PATCH", "/api/v1/project/"+id, "{\"version\":"+nextVersion+",\"descriptionDoc\":"+document+"}", null, token, 200);
        send("PATCH", "/api/v1/project/"+id, "{\"version\":"+nextVersion+",\"title\":\"Panorama atualizado\"}", null, token, 200);
        assertThat(project(id).has("descriptionDoc")).isTrue();

        mvc.perform(get("/api/v1/project/"+id+"/activity").with(other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/project/"+id+"/activity").with(token).param("size", "0"))
            .andExpect(status().isBadRequest());
        JsonNode first = projectActivity(id, 0, 2);
        assertThat(first.path("actor").asString()).isEqualTo("Pessoa");
        assertThat(first.path("hasNext").asBoolean()).isTrue();
        assertThat(first.path("items").values()).extracting(row -> row.path("kind").asString())
            .containsExactly("PROJECT_UPDATED", "DESCRIPTION_UPDATED");
        JsonNode last = projectActivity(id, 1, 2);
        assertThat(last.path("hasNext").asBoolean()).isFalse();
        assertThat(last.path("items").values()).extracting(row -> row.path("kind").asString())
            .containsExactly("PROJECT_CREATED");

        var statistics = em.getEntityManagerFactory().unwrap(org.hibernate.SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        try {
            long before = statistics.getPrepareStatementCount();
            projectActivity(id, 0, 1);
            long one = statistics.getPrepareStatementCount() - before;
            before = statistics.getPrepareStatementCount();
            projectActivity(id, 0, 20);
            assertThat(statistics.getPrepareStatementCount() - before).isEqualTo(one);
        } finally {
            statistics.setStatisticsEnabled(false);
        }

        db.update("update project set description=? where id=?", "Texto escrito pela API anterior", id);
        assertThat(project(id).has("descriptionDoc")).isFalse();
        assertThat(project(id).path("description").asString()).isEqualTo("Texto escrito pela API anterior");
    }

    @Test void objectiveAndTaskChangesAppearInTheProjectFeed() throws Exception {
        JsonNode project = project("DEVELOPMENT");
        long id = project.path("id").asLong();
        send("POST", "/api/v1/project/"+id+"/objectives", "{\"title\":\"Publicar\",\"projectVersion\":"+project.path("version")+"}",
            UUID.randomUUID().toString(), token, 201);
        JsonNode task = task(project);
        send("PATCH", "/api/v1/task/"+task.path("id"), "{\"version\":"+task.path("version")+
            ",\"projectVersion\":"+project(id).path("version")+",\"columnId\":"+project.path("defaultCompletedColumnId")+"}", null, token, 200);
        assertThat(projectActivity(id, 0, 20).path("items").values()).extracting(row -> row.path("kind").asString())
            .containsExactly("TASK_COMPLETED", "TASK_CREATED", "OBJECTIVE_CREATED", "PROJECT_CREATED");
    }
    JsonNode task(JsonNode p) throws Exception {
        String value = "{\"title\":\"Montar formulário\",\"plannedDate\":\"2026-11-13\",\"dueDate\":\"2026-11-20\"";
        if (p != null) value += ",\"projectId\":"+p.path("id")+",\"projectVersion\":"+project(p.path("id").asLong()).path("version");
        return body(send("POST", "/api/v1/task/user/"+owner, value+"}", UUID.randomUUID().toString(), token,201)).path("task");
    }
    JsonNode task(long id) throws Exception {
        return body(mvc.perform(get("/api/v1/task/"+id).with(token)).andExpect(status().isOk()).andReturn());
    }
    String version(JsonNode t, JsonNode p) throws Exception {
        return "\"version\":"+t.path("version")+(p==null ? "" : ",\"projectVersion\":"+project(p.path("id").asLong()).path("version"));
    }


    JsonNode getJson(String url) throws Exception {
        return body(mvc.perform(get(url).with(token)).andExpect(status().isOk()).andReturn());
    }

    @Test void legacyDescriptionSurvivesMigrationAndVersionedUpdates() throws Exception {
        var initial = task(null);
        long id = initial.path("id").asLong();
        String path = "/api/v1/task/" + id;
        var legacy = body(send("PATCH", path,
            "{\"version\":" + initial.path("version") + ",\"description\":\"# Texto literal\\nLinha 2\"}", null, token, 200)).path("task");
        assertThat(task(id).path("description").asText()).isEqualTo("# Texto literal\nLinha 2");
        assertThat(task(id).has("descriptionDoc")).isFalse();
        String rich = """
            {"version":%d,"descriptionDoc":{"schemaVersion":1,"content":{"type":"doc","content":[
              {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Título"}]}
            ]}}}
            """.formatted(legacy.path("version").asLong());
        send("PATCH", path, rich, null, other, 404);
        send("PATCH", path, rich, null, token, 200);
        send("PATCH", path, rich, null, token, 409);
        assertThat(task(id).at("/descriptionDoc/content/content/0/type").asText()).isEqualTo("heading");
        assertThat(task(id).path("description").asText()).isEqualTo("## Título");
        assertThat(getJson("/api/v1/task/user/" + owner + "/all").at("/content/0/descriptionText").asText()).isEqualTo("Título");
        assertThat(getJson("/api/v1/task/user/" + owner + "/all").at("/content/0").has("descriptionDoc")).isFalse();
        db.update("update tasks set description = ?, version = version + 1 where id = ? and user_id = ?", "Editada no rollback", id, owner);
        assertThat(task(id).path("description").asText()).isEqualTo("Editada no rollback");
        assertThat(task(id).has("descriptionDoc")).isFalse();
    }

    @Test void privateAttachmentRequiresOwnershipAndAValidTimeLimitedSignature() throws Exception {
        var first = task(null);
        long taskId = first.path("id").asLong();
        String path = "/api/v1/task/" + taskId + "/attachments";
        byte[] png = Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJk0AAAAASUVORK5CYII=");
        mvc.perform(post(path).queryParam("kind", "image").with(other)
            .contentType("application/octet-stream").content(png)).andExpect(status().isNotFound());
        mvc.perform(post(path).queryParam("kind", "image").with(token)
            .contentType("application/octet-stream").content("Arquivo sem assinatura de imagem")).andExpect(status().isUnprocessableContent());
        mvc.perform(post(path).queryParam("kind", "image").with(token)
            .contentType("application/octet-stream").content(new byte[2 * 1024 * 1024 + 1])).andExpect(status().isUnprocessableContent());
        var uploaded = body(mvc.perform(post(path).queryParam("kind", "image").with(token)
            .contentType("application/octet-stream").content(png)).andExpect(status().isCreated()).andReturn());
        String assetId = uploaded.path("id").asText();
        mvc.perform(get(path + "/" + assetId).with(other)).andExpect(status().isNotFound());
        var signed = getJson(path + "/" + assetId);
        String url = "/api/v1" + signed.path("url").asText(); // relative to the prefix, which the SPA adds
        assertThat(signed.path("expiresAt").asText()).isEqualTo("2026-11-14T02:35:00Z");
        mvc.perform(get(url.substring(0, url.indexOf('?')))).andExpect(status().isNotFound());
        mvc.perform(get(url)).andExpect(status().isOk()).andExpect(content().bytes(png)).andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(get(url).header("Range", "bytes=0-7")).andExpect(status().isPartialContent()).andExpect(content().bytes(Arrays.copyOf(png, 8)));
        mvc.perform(get(url.replace("owner=" + owner, "owner=" + stranger))).andExpect(status().isNotFound());
        mvc.perform(get(url.replaceFirst("expires=\\d+", "expires=1"))).andExpect(status().isNotFound());

        long otherTask = task(null).path("id").asLong();
        String document = """
            {"version":%d,"descriptionDoc":{"schemaVersion":1,"content":{"type":"doc","content":[
              {"type":"paragraph","content":[{"type":"media","attrs":{"kind":"image","label":"Calendário de revisão","src":"oriens-attachment:%s"}}]}
            ]}}}
            """.formatted(first.path("version").asLong(), assetId);
        send("PATCH", "/api/v1/task/" + otherTask, document, null, token, 404);
        send("PATCH", "/api/v1/task/" + taskId, document, null, token, 200);
        assertThat(task(taskId).path("description").asText()).contains("![Calendário de revisão](oriens-attachment:", assetId).doesNotContain("signature=");
    }

    @Test void webmAttachmentCanBeReadAsVideoWithByteRanges() throws Exception {
        long taskId = task(null).path("id").asLong();
        String path = "/api/v1/task/" + taskId + "/attachments";
        byte[] video;
        try (var fixture = getClass().getResourceAsStream("/fixtures/task-description-video.webm")) {
            video = Objects.requireNonNull(fixture).readAllBytes();
        }
        var uploaded = body(mvc.perform(post(path).queryParam("kind", "video").with(token)
            .contentType("application/octet-stream").content(video)).andExpect(status().isCreated()).andReturn());
        assertThat(uploaded.path("contentType").asText()).isEqualTo("video/webm");
        String url = "/api/v1" + getJson(path + "/" + uploaded.path("id").asText()).path("url").asText();
        mvc.perform(get(url).header("Range", "bytes=100-199")).andExpect(status().isPartialContent())
            .andExpect(content().contentTypeCompatibleWith("video/webm")).andExpect(content().bytes(Arrays.copyOfRange(video, 100, 200)));
    }

    @Test void exploreSortsTaskPriorityAndStatusAcrossPagesWithinOwner() throws Exception {
        tx(() -> {
            User workOwner = users.findById(owner).orElseThrow();
            tasks.saveAll(List.of(
                Task.builder().user(workOwner).title("Sem prioridade").priority(Priority.NONE).status(Status.PENDING).build(),
                Task.builder().user(workOwner).title("Urgente").priority(Priority.URGENT).status(Status.ON_DOING).build(),
                Task.builder().user(workOwner).title("Alta").priority(Priority.HIGH).status(Status.BACKLOG).build()));
            return null;
        });
        String path = "/api/v1/task/user/" + owner + "/all?size=1";
        assertThat(getJson(path + "&sortBy=priority&direction=DESC&page=0").at("/content/0/title").asText()).isEqualTo("Urgente");
        assertThat(getJson(path + "&sortBy=priority&direction=DESC&page=1").at("/content/0/title").asText()).isEqualTo("Alta");
        assertThat(getJson(path + "&sortBy=priority&direction=ASC").at("/content/0/title").asText()).isEqualTo("Sem prioridade");
        assertThat(getJson(path + "&sortBy=status&direction=ASC&page=1").at("/content/0/status").asText()).isEqualTo("PENDING");
        mvc.perform(get(path + "&sortBy=priority").with(other)).andExpect(status().isNotFound());
    }

    @Test void exploreSortsProjectsByDescriptionBeforePagination() throws Exception {
        String path = "/api/v1/project/user/" + owner;
        send("POST", path, "{\"title\":\"Primeiro projeto\",\"mode\":\"SIMPLE\",\"description\":\"Revisar conteúdo\"}", UUID.randomUUID().toString(), token, 201);
        send("POST", path, "{\"title\":\"Segundo projeto\",\"mode\":\"SIMPLE\",\"description\":\"Criar conteúdo\"}", UUID.randomUUID().toString(), token, 201);
        assertThat(getJson(path + "?size=1&sortBy=description&direction=ASC").at("/content/0/title").asText()).isEqualTo("Segundo projeto");
        assertThat(getJson(path + "?size=1&sortBy=description&direction=DESC").at("/content/0/title").asText()).isEqualTo("Primeiro projeto");
    }

    Task fixtureTask(String name, String plan, String due, String time, com.oriens.oriens_api.entity.enums.Status status) {
        return tx(() -> tasks.saveAndFlush(Task.builder().user(users.findById(owner).orElseThrow()).title(name)
            .plannedDate(plan == null ? null : LocalDate.parse(plan)).dueDate(due == null ? null : LocalDate.parse(due))
            .startTime(time == null ? null : LocalTime.parse(time)).status(status)
            .completedAt(status == com.oriens.oriens_api.entity.enums.Status.CONCLUDED ? LocalDate.of(2026,11,13) : null).build()));
    }
    @Test @EnabledIfEnvironmentVariable(named="P5_BROWSER_PROOF", matches="1")
    void p5BrowserRoundTripAgainstDisposablePostgres() throws Exception {
        java.nio.file.Path repo = java.nio.file.Path.of("../..").toAbsolutePath().normalize();
        // Explicit --browser requires a production build rather than silently skipping it.
        assertThat(repo.resolve("apps/client/dist/index.html")).exists();
        JsonNode p = project("DEVELOPMENT");
        JsonNode t = body(send("POST", "/api/v1/task/user/"+owner, "{\"title\":\"Integração P5\",\"projectId\":"+p.path("id")+",\"projectVersion\":"+p.path("version")+"}", UUID.randomUUID().toString(), token, 201)).path("task");
        JsonNode standalone = task((JsonNode) null);
        var session = ownerOverHttp();
        var command = new ProcessBuilder("node", "docs/screenshots/projects-refactor/p5/fixture-server.mjs", "apps/client/dist", "4187").directory(repo.toFile()).redirectErrorStream(true);
        command.environment().put("QA_API_ORIGIN", "http://127.0.0.1:"+httpPort);
        command.environment().put("QA_COOKIE", session.cookieHeader());
        Process server = command.start();
        try {
            String ready = new java.io.BufferedReader(new java.io.InputStreamReader(server.getInputStream())).readLine();
            assertThat(ready).contains("Synthetic QA build");
            Process browser = new ProcessBuilder("node", "docs/screenshots/projects-refactor/p5/live-browser.mjs", "http://127.0.0.1:4187", p.path("id").asText(), t.path("id").asText(), standalone.path("id").asText())
                .directory(repo.toFile()).inheritIO().start();
            try {
                assertThat(browser.waitFor(90, TimeUnit.SECONDS)).isTrue();
                assertThat(browser.exitValue()).isZero();
            } finally { if (browser.isAlive()) browser.destroyForcibly(); }
            Process releaseBrowser = new ProcessBuilder("node", "docs/screenshots/projects-refactor/p6/live-browser.mjs", "http://127.0.0.1:4187", p.path("id").asText(), t.path("id").asText())
                .directory(repo.toFile()).inheritIO().start();
            try {
                assertThat(releaseBrowser.waitFor(90, TimeUnit.SECONDS)).isTrue();
                assertThat(releaseBrowser.exitValue()).isZero();
            } finally { if (releaseBrowser.isAlive()) releaseBrowser.destroyForcibly(); }
        } finally { server.destroyForcibly(); server.waitFor(); }
    }

    @Test void p6RegistrationLoginAndRetiredBootstrap() throws Exception {
        String email = UUID.randomUUID()+"@example.invalid";
        mvc.perform(post("/api/v1/user/register").with(csrf()).contentType("application/json").content(
            "{\"id\":"+owner+",\"name\":\"Primeira conta\",\"email\":\""+email+"\",\"password\":\"synthetic-password\",\"role\":\"ADMIN\"}"))
            .andExpect(status().isCreated());
        User registered = users.findByEmail(email).orElseThrow();
        assertThat(registered.getId()).isNotEqualTo(owner);
        assertThat(registered.getRole()).isEqualTo(com.oriens.oriens_api.entity.enums.UserRole.USER);
        assertThat(registered.getPassword()).startsWith("$2").isNotEqualTo("synthetic-password");
        var login = mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json").content(
            "{\"email\":\""+email+"\",\"password\":\"synthetic-password\"}"))
            .andExpect(status().isOk()).andReturn();
        jakarta.servlet.http.Cookie cookie = login.getResponse().getCookie("ORIENS_SESSION");
        assertThat(cookie).isNotNull();
        assertThat(login.getResponse().getHeader("Authorization")).isNull();
        RequestPostProcessor session = request -> { request.setCookies(cookie); return csrf().postProcessRequest(request); };
        send("POST", "/api/v1/project/user/"+registered.getId(), "{\"title\":\"Primeiro projeto\",\"mode\":\"SIMPLE\"}", UUID.randomUUID().toString(), session,201);
        mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json").content(
            "{\"email\":\""+email+"\",\"password\":\"wrong\"}")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/user/init-admin").with(csrf()).param("email", email)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/user/init-admin").param("email", email).with(session)).andExpect(status().isForbidden());
        assertThat(users.findById(registered.getId()).orElseThrow().getRole()).isEqualTo(com.oriens.oriens_api.entity.enums.UserRole.USER);
        // PR5 cutover: the token login is gone and a Bearer header authenticates nothing.
        mvc.perform(post("/authenticate").with(csrf()).contentType("application/json").content(
            "{\"email\":\""+email+"\",\"password\":\"synthetic-password\"}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/project/user/"+registered.getId()).header("Authorization", "Bearer eyJhbGciOiJIUzUxMiJ9.e30.synthetic")).andExpect(status().isUnauthorized());
    }

    @Test void p4AttachStandaloneUsesDestinationProjectVersionAndTransfersRequireBoth() throws Exception {
        JsonNode p = project("DEVELOPMENT"), destination = project("DEVELOPMENT"), t = task((JsonNode) null);
        long id = t.path("id").asLong();
        String attach = "{\"version\":"+t.path("version")+",\"projectId\":"+p.path("id")
            +",\"projectVersion\":"+p.path("version")+",\"columnId\":"+p.path("defaultPendingColumnId")+"}";
        JsonNode linked = body(send("PATCH", "/api/v1/task/"+id, attach, null, token, 200)).path("task");
        assertThat(linked.path("projectId")).isEqualTo(p.path("id"));
        assertThat(linked.path("plannedDate")).isEqualTo(t.path("plannedDate"));
        assertThat(linked.path("dueDate")).isEqualTo(t.path("dueDate"));
        String transfer = "{\"version\":"+linked.path("version")+",\"projectVersion\":"+project(p.path("id").asLong()).path("version")
            +",\"projectId\":"+destination.path("id")+",\"columnId\":"+destination.path("defaultPendingColumnId");
        send("PATCH", "/api/v1/task/"+id, transfer+"}", null, token, 428);
        JsonNode moved = body(send("PATCH", "/api/v1/task/"+id, transfer+",\"targetProjectVersion\":"+destination.path("version")+"}", null, token, 200)).path("task");
        assertThat(moved.path("projectId")).isEqualTo(destination.path("id"));
        assertThat(moved.path("id")).isEqualTo(t.path("id"));
    }

    @Test void p3DayPartitionsInRecifeWithoutDuplicatesAndRangeUsesPlan() throws Exception {
        var pending = com.oriens.oriens_api.entity.enums.Status.PENDING;
        var today = fixtureTask("Hoje e vencida","2026-11-13","2026-11-01",null,pending);
        var previous = fixtureTask("Ontem sem prazo","2026-11-12",null,"09:00:00",pending);
        var future = fixtureTask("Prazo hoje e plano futuro","2026-11-20","2026-11-13",null,pending);
        fixtureTask("Sem datas",null,null,null,pending);
        fixtureTask("Cancelada","2026-11-13","2026-11-01",null,com.oriens.oriens_api.entity.enums.Status.CANCELLED);
        fixtureTask("Feita hoje","2026-11-13",null,null,com.oriens.oriens_api.entity.enums.Status.CONCLUDED);
        fixtureTask("Feita sem plano",null,null,null,com.oriens.oriens_api.entity.enums.Status.CONCLUDED);
        JsonNode day = getJson("/api/v1/task/user/"+owner+"?date=2026-11-13");
        assertThat(day.path("timezone").asText()).isEqualTo("America/Recife");
        assertThat(day.path("planned").size()).isEqualTo(1);
        assertThat(day.path("planned").get(0).path("id").asLong()).isEqualTo(today.getId());
        assertThat(day.path("previousPlans").get(0).path("id").asLong()).isEqualTo(previous.getId());
        assertThat(day.path("deadlineAttention").get(0).path("id").asLong()).isEqualTo(future.getId());
        assertThat(day.path("completed").size()).isEqualTo(1);
        JsonNode otherDay = getJson("/api/v1/task/user/"+owner+"?date=2026-11-20");
        assertThat(otherDay.path("previousPlans").size()).isZero();
        assertThat(otherDay.path("deadlineAttention").size()).isZero();
        assertThat(otherDay.path("planned").get(0).path("id").asLong()).isEqualTo(future.getId());
        JsonNode range = getJson("/api/v1/task/user/"+owner+"/range?startDate=2026-11-13&endDate=2026-11-20");
        assertThat(range.path("tasks").size()).isEqualTo(3);
        assertThat(getJson("/api/v1/task/user/"+owner+"/planning-count?date=2026-11-13&excludeTaskId="+today.getId()).path("activeCount").asInt()).isZero();
        assertThat(getJson("/api/v1/task/user/"+owner+"/planning-count?date=2026-11-13").path("completedCount").asInt()).isEqualTo(1);
        mvc.perform(get("/api/v1/task/user/"+owner+"/range?startDate=2026-11-20&endDate=2026-11-13").with(token)).andExpect(status().isBadRequest());
        for (String path : List.of("/api/v1/task/user/"+owner+"?date=2026-11-13", "/api/v1/task/user/"+owner+"/planning-count?date=2026-11-13", "/api/v1/project/user/"+owner+"/summary"))
            mvc.perform(get(path).with(other)).andExpect(status().isNotFound());
    }
    @Test void p3BoardSummariesFiltersAndAllDataHaveHonestCounts() throws Exception {
        JsonNode p = project("DEVELOPMENT"), t = task(p);
        long id = p.path("id").asLong();
        mvc.perform(get("/api/v1/project/"+id+"/board").with(token))
            .andExpect(header().string("ETag", "\"" + project(id).path("version").asLong() + "\""));
        mvc.perform(get("/api/v1/task/user/"+owner+"/all?startDate=2026-11-13").with(token)).andExpect(status().isBadRequest());
        JsonNode board = getJson("/api/v1/project/"+id+"/board?planning=today&open=true");
        assertThat(board.path("visible").path("totalTasks").asInt()).isEqualTo(1);
        assertThat(board.path("total").path("totalTasks").asInt()).isEqualTo(1);
        assertThat(board.path("tasks").get(0).path("id")).isEqualTo(t.path("id"));
        assertThat(getJson("/api/v1/project/"+id+"/board?planning=unscheduled").path("visible").path("totalTasks").asInt()).isZero();
        assertThat(project(id).path("summary").path("plannedTodayCount").asInt()).isEqualTo(1);
        assertThat(project(id).path("summary").path("nextPlannedTask").path("id")).isEqualTo(t.path("id"));
        JsonNode simple = project("SIMPLE");
        assertThat(simple.path("summary").path("totalTasks").isNull()).isTrue();
        assertThat(simple.path("summary").path("totalObjectives").asInt()).isZero();
        assertThat(getJson("/api/v1/task/user/"+owner+"/all?projectId="+id+"&dateField=dueDate&startDate=2026-11-20&endDate=2026-11-20").path("totalElements").asInt()).isEqualTo(1);
        assertThat(getJson("/api/v1/task/user/"+owner+"/all?dateField=plannedDate&startDate=2026-11-20").path("totalElements").asInt()).isZero();
        mvc.perform(get("/api/v1/task/user/"+owner+"/all?dateField=createdAt").with(token)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/project/"+id+"/board").with(other)).andExpect(status().isNotFound());
        assertThat(getJson("/api/v1/task/user/"+owner+"/summary/weekly-counts").path("startDate").asText()).isEqualTo("2026-11-08");
        assertThat(getJson("/api/v1/project/user/"+owner+"/summary").path("totalProjects").asInt()).isEqualTo(2);
    }
    @Test void sharedTaskFiltersComposeBeforePaginationAndPreserveBoardTotalsAndOwnership() throws Exception {
        JsonNode project = project("DEVELOPMENT");
        long projectId = project.path("id").asLong();
        JsonNode label = body(send("POST", "/api/v1/task-labels/user/" + owner,
            "{\"name\":\"Site\",\"color\":\"BLUE\"}", UUID.randomUUID().toString(), token, 201));
        long labelId = label.path("id").asLong();
        long activeColumn = columns.findByProjectIdOrderByPositionAscIdAsc(projectId).stream()
            .filter(column -> column.getKind() == Status.ON_DOING).findFirst().orElseThrow().getId();
        for (String taskFields : List.of(
                "\"title\":\"Revisão inicial\",\"priority\":\"HIGH\"",
                "\"title\":\"Publicar\",\"description\":\"Revisão do texto\",\"priority\":\"MEDIUM\",\"columnId\":" + activeColumn,
                "\"title\":\"Outra revisão\",\"priority\":\"LOW\"")) {
            String command = "{\"projectId\":" + projectId + ",\"projectVersion\":" + project(projectId).path("version")
                + ",\"labelIds\":[" + labelId + "],\"plannedDate\":\"2026-11-13\"," + taskFields + "}";
            send("POST", "/api/v1/task/user/" + owner, command, UUID.randomUUID().toString(), token, 201);
        }

        String filters = "status=BACKLOG,ON_DOING&priority=HIGH,MEDIUM&search=REVISÃO&labelId=" + labelId
            + "&dateField=plannedDate&startDate=2026-11-13&endDate=2026-11-13";
        String list = "/api/v1/task/user/" + owner + "/all?projectId=" + projectId;
        JsonNode page = getJson(list + "&size=1&" + filters);
        assertThat(page.path("totalElements").asInt()).isEqualTo(2);
        assertThat(page.path("content").size()).isEqualTo(1);
        assertThat(getJson(list + "&size=1&page=1&" + filters).path("content").get(0).path("id"))
            .isNotEqualTo(page.path("content").get(0).path("id"));
        assertThat(getJson(list + "&priority=HIGH").path("totalElements").asInt()).isEqualTo(1);

        String board = "/api/v1/project/" + projectId + "/board";
        JsonNode filtered = getJson(board + "?" + filters);
        assertThat(filtered.path("filtered").asBoolean()).isTrue();
        assertThat(filtered.path("visible").path("totalTasks").asInt()).isEqualTo(2);
        assertThat(filtered.path("total").path("totalTasks").asInt()).isEqualTo(3);
        JsonNode visible = filtered.path("tasks");
        assertThat(List.of(visible.get(0).path("title").asText(), visible.get(1).path("title").asText()))
            .containsExactlyInAnyOrder("Revisão inicial", "Publicar");

        mvc.perform(get(board + "?" + filters).with(other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/task/user/" + stranger + "/all?labelId=" + labelId).with(other))
            .andExpect(status().isNotFound());
        mvc.perform(get(list + "&status=PENDING,INVALID").with(token)).andExpect(status().isBadRequest());
        mvc.perform(get(board + "?dateField=dueDate&startDate=2026-11-14&endDate=2026-11-13")
            .with(token)).andExpect(status().isBadRequest());
    }
    @Test void p3RemindersUsePlanningAcrossMidnightAndRecheckTerminalStates() {
        var pending = com.oriens.oriens_api.entity.enums.Status.PENDING;
        var doing = com.oriens.oriens_api.entity.enums.Status.ON_DOING;
        // Fixed instant is 23:30 in Recife, despite already being the next UTC day.
        var soon = fixtureTask("Início", "2026-11-13", null, "23:40:00", doing);
        var noTime = fixtureTask("Sem horário", "2026-11-13", "2026-11-20", null, pending);
        var lostPlan = fixtureTask("Só planejamento perdido", "2026-11-01", null, "09:00:00", pending);
        var overdue = fixtureTask("Prazo ultrapassado", null, "2026-11-12", null, doing);
        long before = notifications.count();
        reminders.emit(soon.getId(), false); reminders.emit(soon.getId(), false);
        reminders.emit(noTime.getId(), false); reminders.emit(lostPlan.getId(), true);
        reminders.emit(overdue.getId(), true); reminders.emit(overdue.getId(), true);
        assertThat(notifications.count() - before).isEqualTo(2);
        assertThat(tasks.findById(soon.getId()).orElseThrow().isReminderSent()).isTrue();
        var cancelled = fixtureTask("Cancelada", "2026-11-13", "2026-11-12", "23:40:00", com.oriens.oriens_api.entity.enums.Status.CANCELLED);
        reminders.emit(cancelled.getId(), false); reminders.emit(cancelled.getId(), true);
        assertThat(notifications.count() - before).isEqualTo(2);
        var midnight = fixtureTask("Depois da meia-noite", "2026-11-14", null, "00:05:00", pending);
        var boundary = new TaskReminderService(tasks, notificationService,
            Clock.fixed(Instant.parse("2026-11-14T02:55:00Z"), ZoneOffset.UTC));
        tx(() -> { boundary.emit(midnight.getId(), false); boundary.emit(midnight.getId(), false); return null; });
        assertThat(notifications.count() - before).isEqualTo(3);
        fixtureTask("Concluída sem prazo neste mês", "2026-10-01", "2027-01-01", null,
            com.oriens.oriens_api.entity.enums.Status.CONCLUDED);
        var kpi = statistics.getDashboardData(owner).getKpi().getKpis();
        assertThat(kpi.get("completedTasks").getValue()).isEqualTo(1);
        assertThat(kpi.get("productivityRate").getValue()).isZero();
        assertThat(kpi.get("overdueTasks").getValue()).isEqualTo(1);
    }
    @Test void unauthenticatedExpiredAndCrossOwnerRequestsNeverDisclosePersonalData() throws Exception {
        mvc.perform(get("/api/v1/project/user/1")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED")).andExpect(jsonPath("$.traceId").isString());
        mvc.perform(get("/api/v1/task/user/1/all").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
        JsonNode p = project("DEVELOPMENT"), t = task(p);
        for (String url : List.of("/api/v1/project/"+p.path("id"), "/api/v1/project/"+p.path("id")+"/deletion-preview", "/api/v1/task/"+t.path("id"),
                "/api/v1/project/user/"+owner, "/api/v1/project/user/"+owner+"/sidebar", "/api/v1/task/user/"+owner+"/all", "/api/v1/statistics/user/"+owner+"/dashboard"))
            mvc.perform(get(url).with(other)).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
        send("PATCH", "/api/v1/task/"+t.path("id"), "{"+version(t,p)+",\"title\":\"Invadida\"}",null,other,404);
        send("POST", "/api/v1/task/user/"+stranger, "{\"title\":\"Invadida\",\"projectId\":"+p.path("id")+",\"projectVersion\":"+project(p.path("id").asLong()).path("version")+"}",UUID.randomUUID().toString(),other,404);
        mvc.perform(delete("/api/v1/project/"+p.path("id")).with(other).header("If-Match","\"0\"")).andExpect(status().isNotFound());
        mvc.perform(multipart("/api/v1/project/"+p.path("id")+"/picture").file("projectImage",new byte[]{1}).with(r -> {r.setMethod("PUT");return r;})
            .with(other).header("If-Match","\"0\"")).andExpect(status().isNotFound());
        JsonNode objective=body(send("POST","/api/v1/project/"+p.path("id")+"/objectives",
            "{\"projectVersion\":"+project(p.path("id").asLong()).path("version")+",\"title\":\"Resultado\"}",UUID.randomUUID().toString(),token,201)).path("objective");
        String pv=project(p.path("id").asLong()).path("version").toString();
        for(String suffix:List.of("favorite","archive"))
            send("PATCH","/api/v1/project/"+p.path("id")+"/"+suffix,"{\"version\":"+pv+",\""+(suffix.equals("favorite") ? "favorite" : "archived")+"\":true}",null,other,404);
        send("PATCH","/api/v1/project/"+p.path("id"),"{\"version\":"+pv+",\"title\":\"Invadido\"}",null,other,404);
        send("PATCH","/api/v1/project/"+p.path("id")+"/objectives/"+objective.path("id"),"{\"version\":0,\"title\":\"Invadido\"}",null,other,404);
        send("POST","/api/v1/project/"+p.path("id")+"/objectives","{\"projectVersion\":"+pv+",\"title\":\"Invadido\"}",UUID.randomUUID().toString(),other,404);
        send("POST","/api/v1/project/"+p.path("id")+"/columns","{\"projectVersion\":"+pv+",\"name\":\"Invadida\",\"kind\":\"PENDING\"}",UUID.randomUUID().toString(),other,404);
        send("PATCH","/api/v1/project/"+p.path("id")+"/columns/"+p.path("defaultPendingColumnId"),"{\"projectVersion\":"+pv+",\"version\":0,\"name\":\"Invadida\"}",null,other,404);
        send("PATCH","/api/v1/project/"+p.path("id")+"/board-defaults","{\"projectVersion\":"+pv+",\"pendingColumnId\":"+p.path("defaultPendingColumnId")+",\"completedColumnId\":"+p.path("defaultCompletedColumnId")+"}",null,other,404);
        send("POST","/api/v1/project/"+p.path("id")+"/columns/"+p.path("defaultPendingColumnId")+"/remove","{\"projectVersion\":"+pv+"}",null,other,404);
        mvc.perform(delete("/api/v1/project/"+p.path("id")+"/objectives/"+objective.path("id")).with(other).header("If-Match","\"0\"").header("X-Project-Version",pv)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/task/"+t.path("id")).with(other).header("If-Match","\"0\"").header("X-Project-Version",pv)).andExpect(status().isNotFound());
        org.mockito.Mockito.verifyNoInteractions(files);
        assertThat(task(t.path("id").asLong()).path("title").asText()).isEqualTo("Montar formulário");
    }
    @Test void statusPlanningVersionAndSafeProjectionsHaveOneWritePath() throws Exception {
        JsonNode p=project("DEVELOPMENT"), t=task(p); long id=t.path("id").asLong();
        assertThat(t.has("user")).isFalse(); assertThat(t.has("reminderSent")).isFalse();
        mvc.perform(get("/api/v1/task/"+id).with(token)).andExpect(header().string("ETag","\"0\""));
        String patch="{"+version(t,p)+",\"status\":\"CONCLUDED\"}";
        JsonNode done=body(send("PATCH","/api/v1/task/"+id,patch,null,token,200)).path("task");
        assertThat(done.path("columnId")).isEqualTo(p.path("defaultCompletedColumnId"));
        assertThat(done.path("completedAt").asText()).isEqualTo("2026-11-13");
        JsonNode repeated=body(send("PATCH","/api/v1/task/"+id,"{"+version(done,p)+",\"status\":\"CONCLUDED\"}",null,token,200)).path("task");
        assertThat(repeated.path("completedAt")).isEqualTo(done.path("completedAt"));
        send("PATCH","/api/v1/task/"+id,patch,null,token,409);
        send("PATCH","/api/v1/task/"+id,"{\"version\":"+repeated.path("version")+",\"title\":\"Sem projeção\"}",null,token,428);
        JsonNode reopened=body(send("PATCH","/api/v1/task/"+id,"{"+version(repeated,p)+",\"status\":\"PENDING\",\"plannedDate\":null}",null,token,200)).path("task");
        assertThat(reopened.path("completedAt").isNull()).isTrue(); assertThat(reopened.path("plannedDate").isNull()).isTrue();
        assertThat(reopened.path("dueDate").asText()).isEqualTo("2026-11-20");
        long doing=columns.findByProjectIdOrderByPositionAscIdAsc(p.path("id").asLong()).get(2).getId();
        JsonNode moved=body(send("PATCH","/api/v1/task/"+id,"{"+version(reopened,p)+",\"columnId\":"+doing+"}",null,token,200)).path("task");
        assertThat(moved.path("status").asText()).isEqualTo("ON_DOING");
    }
    @Test void creationReplayCanonicalPayloadConflictsExpiredDeletedAndConcurrentKeys() throws Exception {
        String key=UUID.randomUUID().toString(), value="{\"title\":\"Ação\"}";
        MvcResult first=send("POST","/api/v1/task/user/"+owner,value,key,token,201);
        MvcResult again=send("POST","/api/v1/task/user/"+owner,"{\"priority\":\"NONE\",\"title\":\" Ação \"}",key,token,201);
        // An explicit priority other than the default is a different request under the same key.
        send("POST","/api/v1/task/user/"+owner,"{\"priority\":\"MEDIUM\",\"title\":\"Ação\"}",key,token,409);
        assertThat(body(again)).isEqualTo(body(first)); assertThat(again.getResponse().getHeader("ETag")).isEqualTo(first.getResponse().getHeader("ETag"));
        send("POST","/api/v1/task/user/"+owner,"{\"title\":\"Outra\"}",key,token,409);
        long id=body(first).path("task").path("id").asLong();
        mvc.perform(delete("/api/v1/task/"+id).with(token).header("If-Match","\"0\"")).andExpect(status().isOk());
        send("POST","/api/v1/task/user/"+owner,value,key,token,410);
        String expired=UUID.randomUUID().toString(); send("POST","/api/v1/task/user/"+owner,value,expired,token,201);
        tx(() -> { CreationReceipt r=receipts.findByUserIdAndOperationAndIdempotencyKey(owner,"task:create",UUID.fromString(expired)).orElseThrow();
            r.setCreatedAt(Instant.parse("2026-11-10T00:00:00Z")); r.setExpiresAt(Instant.parse("2026-11-11T00:00:00Z")); receipts.save(r); return null; });
        creation.cleanExpiredBodies(); send("POST","/api/v1/task/user/"+owner,value,expired,token,410);
        String race=UUID.randomUUID().toString(); ExecutorService pool=Executors.newFixedThreadPool(2);
        try {
            CountDownLatch start=new CountDownLatch(1);
            Callable<JsonNode> action=() -> {start.await(); return body(send("POST","/api/v1/task/user/"+owner,value,race,token,201));};
            Future<JsonNode> a=pool.submit(action), b=pool.submit(action); start.countDown();
            assertThat(a.get(10,TimeUnit.SECONDS)).isEqualTo(b.get(10,TimeUnit.SECONDS));
        } finally { pool.shutdownNow(); }
    }
    @Test void malformedBodiesOldWritersAndVersionHeadersCannotOverwriteNewState() throws Exception {
        JsonNode p=project("SIMPLE"), t=task(null); long id=t.path("id").asLong();
        send("PUT","/api/v1/task/"+id,"{}",null,token,410); send("PUT","/api/v1/project/"+p.path("id"),"{}",null,token,410);
        for(String url:List.of("/api/v1/project/"+p.path("id")+"/objective/0", "/api/v1/project/"+p.path("id")+"/unarchive"))
            send("PATCH",url,"{}",null,token,410);
        send("PATCH","/api/v1/task/"+id,"{\"title\":\"Sem versão\"}",null,token,428);
        for(String value:List.of("{\"version\":0,\"userId\":1}", "{\"version\":0.5}", "{\"version\":\"0\"}",
                "{\"version\":0,\"dueDate\":\"2026-02-29\"}", "{\"version\":0,\"status\":4}", "{\"version\":0,\"version\":1}", "{\"version\":0,\"plannedDate\":[2026,11,13]}",
                "{\"version\":0,\"startTime\":\"24:00:00\"}", "{\"version\":0,\"startTime\":\"12:00\"}"))
            send("PATCH","/api/v1/task/"+id,value,null,token,400);
        send("POST","/api/v1/task/user/"+owner,"{\"title\":\"Sem chave\"}",null,token,428);
        send("POST","/api/v1/task/user/"+owner,"{\"title\":\"Chave inválida\"}","bad",token,400);
        mvc.perform(patch("/api/v1/task/"+id).with(token).header("If-Match","\"9\"")
            .contentType("application/json").content("{\"version\":0}")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/v1/task/"+id).with(token).header("If-Match","*")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/v1/task/"+id).with(token)).andExpect(status().is(428));
        send("POST","/api/v1/task/user/"+owner,"{\"title\":\" \",\"startTime\":\"12:00:00\"}",UUID.randomUUID().toString(),token,422);
    }
    @Test void objectivesConversionAndDeletionPreserveTasksAndRejectStalePreview() throws Exception {
        JsonNode p=project("SIMPLE"); long pid=p.path("id").asLong();
        String key=UUID.randomUUID().toString(), command="{\"projectVersion\":0,\"title\":\"Receber contatos\"}";
        JsonNode o=body(send("POST","/api/v1/project/"+pid+"/objectives",command,key,token,201)).path("objective");
        JsonNode replay=body(send("POST","/api/v1/project/"+pid+"/objectives",command,key,token,201)).path("objective"); assertThat(replay).isEqualTo(o);
        for(int i=0;i<2;i++) send("PATCH","/api/v1/project/"+pid+"/mode","{\"version\":"+project(pid).path("version")+",\"mode\":\"DEVELOPMENT\"}",null,token,200);
        assertThat(columns.countByProjectId(pid)).isEqualTo(5);
        send("PATCH","/api/v1/project/"+pid+"/mode","{\"version\":"+project(pid).path("version")+",\"mode\":\"SIMPLE\"}",null,token,422);
        JsonNode t=task(project(pid)); long tid=t.path("id").asLong();
        t=body(send("PATCH","/api/v1/task/"+tid,"{"+version(t,p)+",\"objectiveId\":"+o.path("id")+"}",null,token,200)).path("task");
        JsonNode edited=body(send("PATCH","/api/v1/project/"+pid+"/objectives/"+o.path("id"),"{\"version\":0,\"title\":\"Novo título\"}",null,token,200)).path("objective");
        assertThat(edited.path("status").asText()).isEqualTo("PENDING");
        mvc.perform(delete("/api/v1/project/"+pid+"/objectives/"+o.path("id")).with(token).header("If-Match","\""+edited.path("version").asLong()+"\"")
            .header("X-Project-Version",project(pid).path("version").asLong())).andExpect(status().isOk()).andExpect(jsonPath("$.detachedTaskCount").value(1));
        assertThat(task(tid).path("objectiveId").isNull()).isTrue();
        JsonNode preview=body(mvc.perform(get("/api/v1/project/"+pid+"/deletion-preview").with(token)).andExpect(status().isOk()).andReturn());
        task(project(pid));
        mvc.perform(delete("/api/v1/project/"+pid).with(token).header("If-Match","\""+preview.path("projectVersion").asLong()+"\"")).andExpect(status().isConflict());
        mvc.perform(delete("/api/v1/project/"+pid).with(token).header("If-Match","\""+project(pid).path("version").asLong()+"\"")).andExpect(status().isNoContent());
        JsonNode detached=task(tid); assertThat(detached.path("projectId").isNull()).isTrue(); assertThat(detached.path("plannedDate")).isEqualTo(t.path("plannedDate"));
        assertThat(detached.path("dueDate")).isEqualTo(t.path("dueDate")); assertThat(detached.path("status")).isEqualTo(t.path("status"));
        send("POST","/api/v1/project/"+pid+"/objectives",command,key,token,410);
    }
    @Test void boardConfigurationReturnsStructuralVersionsAndRemovesColumnsAtomically() throws Exception {
        JsonNode p=project("DEVELOPMENT"); long pid=p.path("id").asLong(); JsonNode t=task(p);
        String key=UUID.randomUUID().toString();
        String value="{\"projectVersion\":"+project(pid).path("version")+",\"name\":\"Triagem\",\"kind\":\"PENDING\"}";
        JsonNode config=body(send("POST","/api/v1/project/"+pid+"/columns",value,key,token,201));
        assertThat(config.path("columns").size()).isEqualTo(6);
        assertThat(body(send("POST","/api/v1/project/"+pid+"/columns",value,key,token,201))).isEqualTo(config);
        JsonNode backlog=config.path("columns").get(5); long cid=backlog.path("id").asLong();
        send("PATCH","/api/v1/project/"+pid+"/columns/"+p.path("defaultPendingColumnId"),
            "{\"version\":0,\"projectVersion\":"+config.path("projectVersion")+",\"kind\":\"CANCELLED\"}",null,token,422);
        JsonNode renamed=body(send("PATCH","/api/v1/project/"+pid+"/columns/"+cid,
            "{\"version\":0,\"projectVersion\":"+config.path("projectVersion")+",\"name\":\"Próximas\"}",null,token,200));
        java.util.List<String> reversed=new java.util.ArrayList<>();
        renamed.path("columns").forEach(c -> reversed.add(0,c.path("id").asText()));
        String ids=String.join(",",reversed);
        JsonNode ordered=body(send("PUT","/api/v1/project/"+pid+"/columns/order",
            "{\"projectVersion\":"+renamed.path("projectVersion")+",\"columnIds\":["+ids+"]}",null,token,200));
        assertThat(ordered.path("columns").get(0).path("id").asLong()).isEqualTo(cid);
        String remove="{\"projectVersion\":"+ordered.path("projectVersion")+",\"targetColumnId\":"+cid+",\"replacementPendingColumnId\":"+cid+"}";
        JsonNode removed=body(send("POST","/api/v1/project/"+pid+"/columns/"+p.path("defaultPendingColumnId")+"/remove",remove,null,token,200));
        assertThat(removed.path("movedTaskCount").asLong()).isEqualTo(1);
        assertThat(removed.path("invalidateBoard").asBoolean()).isTrue();
        assertThat(task(t.path("id").asLong()).path("columnId").asLong()).isEqualTo(cid);
        assertThat(project(pid).path("defaultPendingColumnId").asLong()).isEqualTo(cid);
    }

    @Test void projectListFiltersPinnedAndModeOnTheServerSoPagesStayComplete() throws Exception {
        JsonNode simple=project("SIMPLE"), development=project("DEVELOPMENT");
        send("PATCH","/api/v1/project/"+simple.path("id")+"/favorite","{\"version\":"+project(simple.path("id").asLong()).path("version")+",\"favorite\":true}",null,token,200);
        JsonNode bySimple=getJson("/api/v1/project/user/"+owner+"?mode=SIMPLE");
        assertThat(bySimple.path("totalElements").asLong()).isEqualTo(1);
        assertThat(bySimple.path("content").get(0).path("id").asLong()).isEqualTo(simple.path("id").asLong());
        JsonNode byDevelopment=getJson("/api/v1/project/user/"+owner+"?mode=DEVELOPMENT");
        assertThat(byDevelopment.path("content").get(0).path("id").asLong()).isEqualTo(development.path("id").asLong());
        JsonNode pinned=getJson("/api/v1/project/user/"+owner+"?favorite=true");
        assertThat(pinned.path("totalElements").asLong()).isEqualTo(1);
        assertThat(getJson("/api/v1/project/user/"+owner+"?favorite=true&mode=DEVELOPMENT").path("totalElements").asLong()).isZero();
        assertThat(getJson("/api/v1/project/user/"+owner).path("totalElements").asLong()).isEqualTo(2);
    }

    @Test void backlogIsItsOwnStateAndStillOpenWork() throws Exception {
        JsonNode p=project("DEVELOPMENT"); JsonNode t=task(p);
        assertThat(t.path("status").asText()).isEqualTo("BACKLOG");
        assertThat(t.path("columnId").asLong()).isEqualTo(p.path("defaultPendingColumnId").asLong());
        JsonNode day=getJson("/api/v1/task/user/"+owner+"?date=2026-11-13");
        assertThat(day.path("planned").size()).isEqualTo(1);
        assertThat(day.path("planned").get(0).path("id").asLong()).isEqualTo(t.path("id").asLong());
        JsonNode open=getJson("/api/v1/project/"+p.path("id")+"/board?open=true");
        assertThat(open.path("tasks").size()).isEqualTo(1);
        assertThat(open.path("tasks").get(0).path("status").asText()).isEqualTo("BACKLOG");
        // Asking for To-Do moves it out of the backlog into the first To-Do column.
        JsonNode todo=body(send("PATCH","/api/v1/task/"+t.path("id"),"{"+version(t,p)+",\"status\":\"PENDING\"}",null,token,200)).path("task");
        assertThat(todo.path("status").asText()).isEqualTo("PENDING");
        assertThat(todo.path("columnId").asLong()).isNotEqualTo(p.path("defaultPendingColumnId").asLong());
    }

    @Test void projectDeletionAndConcurrentTaskCreationSerializeWithoutOrphans() throws Exception {
        JsonNode p=project("DEVELOPMENT"); long pid=p.path("id").asLong();
        CountDownLatch locked=new CountDownLatch(1), release=new CountDownLatch(1), attempted=new CountDownLatch(1);
        ExecutorService pool=Executors.newFixedThreadPool(2);
        try {
            Future<?> deletion=pool.submit(() -> tx(() -> {
                projects.lockOwned(pid,owner).orElseThrow(); locked.countDown();
                try {
                    if(!release.await(5,TimeUnit.SECONDS)) throw new IllegalStateException("timeout");
                    mvc.perform(delete("/api/v1/project/"+pid).with(token).header("If-Match","\""+p.path("version").asLong()+"\""))
                        .andExpect(status().isNoContent());
                } catch(Exception e) { throw new RuntimeException(e); }
                return null;
            }));
            assertThat(locked.await(5,TimeUnit.SECONDS)).isTrue();
            Future<?> insertion=pool.submit(() -> {
                attempted.countDown();
                try { send("POST","/api/v1/task/user/"+owner,"{\"title\":\"Concorrente\",\"projectId\":"+pid+",\"projectVersion\":0}",UUID.randomUUID().toString(),token,404); }
                catch(Exception e) { throw new RuntimeException(e); }
            });
            assertThat(attempted.await(5,TimeUnit.SECONDS)).isTrue();
            boolean waiting=false;
            for(int attempt=0; attempt<100 && !waiting; attempt++) {
                waiting=tx(() -> ((Number) em.createNativeQuery("select count(*) from pg_stat_activity where datname=current_database() and wait_event_type='Lock'").getSingleResult()).longValue()>0);
                if(!waiting) Thread.sleep(20);
            }
            assertThat(waiting).as("creation actually waits on the project's database lock").isTrue();
            release.countDown();
            deletion.get(10,TimeUnit.SECONDS); insertion.get(10,TimeUnit.SECONDS);
            assertThat(tasks.countByProjectId(pid)).isZero(); assertThat(projects.findById(pid)).isEmpty();
        } finally { release.countDown(); pool.shutdownNow(); }
    }

    @Test void failedCreationRollsBackResourceStructureAndReceiptBeforeRetry() throws Exception {
        String key=UUID.randomUUID().toString(); long before=projects.count();
        send("POST","/api/v1/project/user/"+owner,"{\"title\":\"Sem modo\"}",key,token,422);
        send("POST","/api/v1/project/user/"+owner,"{\"title\":\"Projeto\",\"mode\":\"DEVELOPMENT\",\"objectives\":[{\"title\":\" \"}]}",key,token,422);
        assertThat(projects.count()).isEqualTo(before);
        assertThat(receipts.findByUserIdAndOperationAndIdempotencyKey(owner,"project:create",UUID.fromString(key))).isEmpty();
        JsonNode p=body(send("POST","/api/v1/project/user/"+owner,"{\"title\":\"Projeto\",\"mode\":\"DEVELOPMENT\"}",key,token,201));
        assertThat(columns.countByProjectId(p.path("id").asLong())).isEqualTo(5);
        JsonNode replay=body(send("POST","/api/v1/project/user/"+owner,"{\"mode\":\"DEVELOPMENT\",\"title\":\"Projeto\",\"objectives\":[]}",key,token,201));
        assertThat(replay).isEqualTo(p);
        mvc.perform(delete("/api/v1/project/"+p.path("id")).with(token).header("If-Match","\""+p.path("version").asLong()+"\"")).andExpect(status().isNoContent());
        send("POST","/api/v1/project/user/"+owner,"{\"title\":\"Projeto\",\"mode\":\"DEVELOPMENT\"}",key,token,410);
    }


    @Test void taskLabelsAreIdempotentOwnedAndVisibleInTaskProjections() throws Exception {
        String endpoint = "/api/v1/task-labels/user/" + owner;
        String key = UUID.randomUUID().toString();
        String payload = "{\"name\":\"Frontend\",\"color\":\"BLUE\"}";
        JsonNode label = body(send("POST", endpoint, payload, key, token, 201));
        assertThat(body(send("POST", endpoint, payload, key, token, 201)).path("id")).isEqualTo(label.path("id"));
        send("POST", endpoint, "{\"name\":\"Outro\",\"color\":\"BLUE\"}", key, token, 409);
        send("POST", endpoint, "{\"name\":\"frontend\",\"color\":\"RED\"}", UUID.randomUUID().toString(), token, 400);
        send("POST", endpoint, "{\"name\":\"Nome\",\"color\":\"INVALID\"}", UUID.randomUUID().toString(), token, 400);
        mvc.perform(get(endpoint).with(other)).andExpect(status().isNotFound());
        JsonNode foreign = body(send("POST", "/api/v1/task-labels/user/"+stranger, payload, UUID.randomUUID().toString(), other, 201));
        send("POST", "/api/v1/task/user/"+owner, "{\"title\":\"Invasão\",\"labelIds\":["+foreign.path("id")+"]}", UUID.randomUUID().toString(), token, 404);
        JsonNode t = body(send("POST", "/api/v1/task/user/"+owner, "{\"title\":\"Etiquetada\",\"plannedDate\":\"2026-11-13\",\"dueDate\":\"2026-11-20\",\"labelIds\":["+label.path("id")+"]}", UUID.randomUUID().toString(), token, 201)).path("task");
        long id = t.path("id").asLong();
        assertThat(t.path("labels").get(0).path("name").asText()).isEqualTo("Frontend");
        assertThat(getJson("/api/v1/task/user/"+owner+"?date=2026-11-13").path("planned").toString()).contains("Frontend");
        assertThat(getJson("/api/v1/task/user/"+owner+"/range?startDate=2026-11-13&endDate=2026-11-13").path("tasks").toString()).contains("Frontend");
        JsonNode changed = body(mvc.perform(put("/api/v1/task-labels/"+label.path("id")).with(token)
            .header("If-Match", "\""+label.path("version").asLong()+"\"").contentType("application/json")
            .content("{\"name\":\"Interface\",\"color\":\"GREEN\"}")).andExpect(status().isOk()).andReturn());
        assertThat(task(id).path("labels").get(0).path("name").asText()).isEqualTo("Interface");
        mvc.perform(delete("/api/v1/task-labels/"+label.path("id")).with(token).header("If-Match", "\"0\""))
            .andExpect(status().isConflict());
        mvc.perform(delete("/api/v1/task-labels/"+label.path("id")).with(token).header("If-Match", "\""+changed.path("version").asLong()+"\""))
            .andExpect(status().isNoContent());
        JsonNode after = task(id);
        assertThat(after.path("labels").size()).isZero();
        assertThat(after.path("version").asLong()).isEqualTo(t.path("version").asLong()+1);
        assertThat(after.path("dueDate")).isEqualTo(t.path("dueDate"));
        assertThat(after.path("status")).isEqualTo(t.path("status"));
        send("PATCH", "/api/v1/task/"+id, "{\"version\":"+t.path("version")+",\"labelIds\":[]}", null, token, 409);
        send("POST", endpoint, payload, key, token, 410);
    }

    @Test void labelPatchAdvancesVersionAndLegacyReceiptHashesRemainStable() throws Exception {
        String key = UUID.randomUUID().toString();
        JsonNode created = body(send("POST", "/api/v1/task/user/"+owner, "{\"title\":\"Legado\"}", key, token, 201)).path("task");
        JsonNode replay = body(send("POST", "/api/v1/task/user/"+owner, "{\"title\":\"Legado\",\"labelIds\":[]}", key, token, 201)).path("task");
        assertThat(replay.path("id")).isEqualTo(created.path("id"));
        Map<String,Object> legacy = new TreeMap<>();
        for (String field : List.of("description","projectId","projectVersion","objectiveId","columnId","plannedDate","startTime","dueDate","location")) legacy.put(field,null);
        // An omitted priority is hashed as its effective value, NONE since V12.
        legacy.put("title","Legado"); legacy.put("priority","NONE");
        String expected = HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(legacy)));
        assertThat(receipts.findByUserIdAndOperationAndIdempotencyKey(owner,"task:create",UUID.fromString(key)).orElseThrow().getPayloadSha256()).isEqualTo(expected);
        JsonNode label = body(send("POST", "/api/v1/task-labels/user/"+owner, "{\"name\":\"Pesquisa\",\"color\":\"YELLOW\"}", UUID.randomUUID().toString(), token, 201));
        JsonNode updated = body(send("PATCH", "/api/v1/task/"+created.path("id"), "{\"version\":"+created.path("version")+",\"labelIds\":["+label.path("id")+"]}", null, token, 200)).path("task");
        assertThat(updated.path("version").asLong()).isEqualTo(created.path("version").asLong()+1);
        assertThat(updated.path("labels").size()).isEqualTo(1);
        send("PATCH", "/api/v1/task/"+created.path("id"), "{\"version\":"+updated.path("version")+",\"labelIds\":null}", null, token, 400);
    }

    @Test @EnabledIfEnvironmentVariable(named="LABEL_BROWSER_PROOF", matches="1")
    void labelsBrowserRoundTripAgainstDisposablePostgres() throws Exception {
        java.nio.file.Path repo = java.nio.file.Path.of("../..").toAbsolutePath().normalize();
        assertThat(repo.resolve("apps/client/dist/index.html")).exists();
        JsonNode project = project("DEVELOPMENT");
        JsonNode linked = task(project), standalone = task((JsonNode) null);
        var session = ownerOverHttp();
        var command = new ProcessBuilder("node", "docs/screenshots/projects-refactor/p5/fixture-server.mjs", "apps/client/dist", "4202").directory(repo.toFile()).redirectErrorStream(true);
        command.environment().put("QA_API_ORIGIN", "http://127.0.0.1:"+httpPort);
        command.environment().put("QA_COOKIE", session.cookieHeader());
        Process server = command.start();
        try {
            assertThat(new java.io.BufferedReader(new java.io.InputStreamReader(server.getInputStream())).readLine()).contains("Synthetic QA build");
            Process browser = new ProcessBuilder("node", "docs/screenshots/task-labels/live-browser.mjs", "http://127.0.0.1:4202", project.path("id").asText(), linked.path("id").asText(), standalone.path("id").asText())
                .directory(repo.toFile()).inheritIO().start();
            try { assertThat(browser.waitFor(120, TimeUnit.SECONDS)).isTrue(); assertThat(browser.exitValue()).isZero(); }
            finally { if (browser.isAlive()) browser.destroyForcibly(); }
            assertThat(task(linked.path("id").asLong()).path("labels").size()).isZero();
            assertThat(task(standalone.path("id").asLong()).path("labels").size()).isZero();
        } finally { server.destroyForcibly(); server.waitFor(); }
    }
}
