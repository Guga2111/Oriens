package com.oriens.oriens_api.work;

import com.oriens.oriens_api.support.SignedIn;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.contract.ContractFile;
import com.oriens.oriens_api.entity.Notification;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.NotificationRepository;
import com.oriens.oriens_api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.orm.jpa.support.OpenEntityManagerInViewInterceptor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static com.oriens.oriens_api.security.ApiPrefix.V1;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Task #179: spring.jpa.open-in-view is off, so no Hibernate session is open while a response is written. The full
 * application on PostgreSQL, with data created through the API (including a task with labels and a habit with an
 * execution), answers every GET route of the contract it can resolve with 2xx, except the MCP routes listed below; a
 * LazyInitializationException would surface as a 500.
 */
@SpringBootTest(properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.jpa.hibernate.ddl-auto=validate", "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-oiv-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-oiv-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-oiv-task"
})
@AutoConfigureMockMvc
@PostgresTest
class OpenInViewPostgresTest {
    private static final Pattern VARIABLE = Pattern.compile("\\{(\\w+)}");

    /**
     * The only GET routes allowed to answer something other than 2xx: MCP is off here (McpPostgresTest covers it on),
     * and no entertainment source is configured, so the catalog search answers 503 (EntertainmentCatalogPostgresTest).
     * Descobrir needs the type to discover, so without parameters it answers 400 (EntertainmentDiscoverPostgresTest).
     */
    private static final Map<String, Integer> EXPECTED_NOT_OK = Map.of(
        "/.well-known/oauth-protected-resource", 404, "/.well-known/oauth-protected-resource/mcp", 404,
        V1 + "/integrations/mcp/connections", 404, V1 + "/integrations/mcp/setup", 404, V1 + "/entertainment/search", 503,
        V1 + "/entertainment/discover", 400);
    /** Protocol routes the web session never reaches (SessionAuthPostgresTest); the test principal would. */
    private static final Set<String> WITHOUT_SESSION = Set.of("/.well-known/oauth-protected-resource",
        "/.well-known/oauth-protected-resource/mcp", V1 + "/integrations/mcp/connections", V1 + "/integrations/mcp/setup");

    @Autowired MockMvc mvc;
    @Autowired JsonMapper json;
    @Autowired UserRepository users;
    @Autowired NotificationRepository notifications;
    @Autowired ApplicationContext context;

    @Test
    void openInViewIsOffInTheApplicationProperties() {
        assertThat(context.getBeansOfType(OpenEntityManagerInViewInterceptor.class)).isEmpty();
    }

    @Test
    void everyGetRouteAnswersWithoutAServerErrorAndWithoutASession() throws Exception {
        User owner = new User(); owner.setName("Pessoa"); owner.setEmail(UUID.randomUUID() + "@example.invalid"); owner.setPassword("synthetic");
        owner = users.save(owner);
        RequestPostProcessor token = SignedIn.as(owner.getEmail(), "ADMIN");
        String user = owner.getId().toString();
        String today = LocalDate.now(ProductClockConfiguration.ZONE).toString();

        JsonNode project = send(post("/api/v1/project/user/" + user), "{\"title\":\"Site\",\"mode\":\"DEVELOPMENT\"}", token);
        JsonNode label = send(post("/api/v1/task-labels/user/" + user), "{\"name\":\"Site\",\"color\":\"BLUE\"}", token);
        JsonNode task = send(post("/api/v1/task/user/" + user), "{\"title\":\"Formulário\",\"plannedDate\":\"" + today + "\",\"dueDate\":\""
            + today + "\",\"projectId\":" + project.path("id") + ",\"projectVersion\":" + project.path("version")
            + ",\"labelIds\":[" + label.path("id") + "]}", token).path("task");
        assertThat(task.path("labels")).as("the task carries a non-empty lazy label collection").isNotEmpty();
        JsonNode habit = send(post("/api/v1/habits/user/" + user), "{\"name\":\"Ler\",\"weekdays\":[" + LocalDate.parse(today).getDayOfWeek().getValue()
            + "],\"startDate\":\"" + today + "\"}", token);
        var execution = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/habits/user/" + user + "/" + habit.path("id")
            + "/executions/" + today).with(token).contentType("application/json")
            .content("{\"version\":" + habit.path("version") + ",\"completed\":true}")).andReturn().getResponse();
        assertThat(execution.getStatus()).as(execution.getContentAsString()).isEqualTo(200);
        send(post("/api/v1/task/user/" + user), "{\"title\":\"Avulsa\",\"dueDate\":\"" + today + "\"}", token);
        JsonNode tag = send(post("/api/v1/financial/user/" + user + "/tags"), "{\"name\":\"Mercado\",\"color\":\"#112233\"}", token);
        JsonNode entry = send(post("/api/v1/financial/user/" + user + "/entries"), "{\"amount\":12.5,\"tagId\":" + tag.path("id")
            + ",\"entryDate\":\"" + today + "\",\"isRecurring\":false,\"description\":\"Café\"}", token);
        JsonNode investment = send(post("/api/v1/financial/user/" + user + "/investments"),
            "{\"name\":\"FII\",\"assetClass\":\"REAL_ESTATE_FUNDS\",\"initialValue\":1.00,\"valuedOn\":\"" + today + "\"}", token);
        JsonNode ticket = send(post("/api/v1/support/user/" + user + "/ticket"), "{\"subject\":\"Ajuda\",\"message\":\"Texto\"}", token);
        notifications.save(new Notification("Tarefa vence hoje", owner));

        Map<String, String> ids = Map.of("project", project.path("id").asString(), "task", task.path("id").asString(),
            "tag", tag.path("id").asString(), "entry", entry.path("id").asString(), "ticket", ticket.path("id").asString(),
            "investment", investment.path("id").asString());
        JsonNode contract = json.readTree(Files.readString(ContractFile.path()));
        List<String> called = new ArrayList<>(), skipped = new ArrayList<>(), serverErrors = new ArrayList<>();
        Map<String, Integer> notOk = new TreeMap<>();
        for (var route : contract.get("paths").properties()) {
            JsonNode operation = route.getValue().get("get");
            if (operation == null) continue;
            String path = resolve(route.getKey(), user, ids);
            if (path == null) { skipped.add(route.getKey()); continue; }
            var request = WITHOUT_SESSION.contains(route.getKey()) ? get(path) : get(path).with(token);
            for (JsonNode parameter : operation.path("parameters")) {
                if (!parameter.path("in").asString().equals("query") || !parameter.path("required").asBoolean()) continue;
                String name = parameter.path("name").asString();
                request.param(name, switch (name) {
                    case "kind" -> "completed";
                    case "email" -> owner.getEmail();
                    case "client" -> "codex";
                    case "month" -> today.substring(0, 7);
                    default -> today;
                });
            }
            if (path.equals(V1 + "/entertainment/releases")) request.param("view", "MY_LIST");
            var response = mvc.perform(request).andReturn().getResponse();
            called.add(path + " " + response.getStatus());
            if (response.getStatus() >= 300) notOk.put(route.getKey(), response.getStatus());
            if (response.getStatus() >= 500 && !EXPECTED_NOT_OK.containsKey(route.getKey())) serverErrors.add(path + " -> " + response.getContentAsString());
        }
        System.out.println("open-in-view sweep: " + called.size() + " GET routes called, skipped " + skipped);
        assertThat(serverErrors).isEmpty();
        // Every other route reached its controller and serialized a body: a 4xx would hide a missed serialization.
        assertThat(notOk).isEqualTo(new TreeMap<>(EXPECTED_NOT_OK));
        assertThat(called).hasSizeGreaterThan(50);
    }

    /** Fills path variables with the owner and the resources created above; routes needing anything else are skipped. */
    private static String resolve(String template, String user, Map<String, String> ids) {
        Matcher matcher = VARIABLE.matcher(template);
        StringBuilder path = new StringBuilder();
        while (matcher.find()) {
            String value = switch (matcher.group(1)) {
                case "userId" -> user;
                case "ticketId" -> ids.get("ticket");
                case "status" -> "OPEN";
                case "id" -> template.startsWith(V1 + "/user/") ? user
                    : template.startsWith(V1 + "/project/") ? ids.get("project")
                    : template.startsWith(V1 + "/task/") ? ids.get("task")
                    : template.contains("/tags/") ? ids.get("tag")
                    : template.contains("/entries/") ? ids.get("entry")
                    : template.contains("/investments/") ? ids.get("investment") : null;
                default -> null;
            };
            if (value == null) return null;
            matcher.appendReplacement(path, value);
        }
        return matcher.appendTail(path).toString();
    }

    private JsonNode send(MockHttpServletRequestBuilder request, String body, RequestPostProcessor token) throws Exception {
        var response = mvc.perform(request.with(token).header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content(body)).andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isBetween(200, 299);
        return json.readTree(response.getContentAsString());
    }
}
