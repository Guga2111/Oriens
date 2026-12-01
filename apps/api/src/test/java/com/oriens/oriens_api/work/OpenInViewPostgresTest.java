package com.oriens.oriens_api.work;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.oriens.oriens_api.configuration.ProductClockConfiguration;
import com.oriens.oriens_api.entity.Notification;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.NotificationRepository;
import com.oriens.oriens_api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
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
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Task #179: spring.jpa.open-in-view is off, so no Hibernate session is open while a response is written. The full
 * application on PostgreSQL, with data created through the API, answers every GET route of the contract without a
 * 500; a LazyInitializationException would surface as one.
 */
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-open-in-view-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=${P2_JDBC_URL}", "spring.datasource.username=postgres", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate", "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-oiv-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-oiv-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-oiv-task"
})
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "P2_JDBC_URL", matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/oriens_(p2|mcp)_proof")
class OpenInViewPostgresTest {
    private static final Pattern VARIABLE = Pattern.compile("\\{(\\w+)}");

    @Autowired MockMvc mvc;
    @Autowired JsonMapper json;
    @Autowired Algorithm jwtAlgorithm;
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
        String token = "Bearer " + JWT.create().withSubject(owner.getEmail()).withClaim("role", "ADMIN")
            .withExpiresAt(new Date(System.currentTimeMillis() + 120_000)).sign(jwtAlgorithm);
        String user = owner.getId().toString();
        String today = LocalDate.now(ProductClockConfiguration.ZONE).toString();

        JsonNode project = send(post("/project/user/" + user), "{\"title\":\"Site\",\"mode\":\"DEVELOPMENT\"}", token);
        JsonNode task = send(post("/task/user/" + user), "{\"title\":\"Formulário\",\"plannedDate\":\"" + today + "\",\"dueDate\":\""
            + today + "\",\"projectId\":" + project.path("id") + ",\"projectVersion\":" + project.path("version") + "}", token).path("task");
        send(post("/task/user/" + user), "{\"title\":\"Avulsa\",\"dueDate\":\"" + today + "\"}", token);
        JsonNode tag = send(post("/financial/user/" + user + "/tags"), "{\"name\":\"Mercado\",\"color\":\"#112233\"}", token);
        JsonNode entry = send(post("/financial/user/" + user + "/entries"), "{\"amount\":12.5,\"tagId\":" + tag.path("id")
            + ",\"entryDate\":\"" + today + "\",\"isRecurring\":false,\"description\":\"Café\"}", token);
        JsonNode investment = send(post("/financial/user/" + user + "/investments"),
            "{\"name\":\"FII\",\"assetClass\":\"REAL_ESTATE_FUNDS\",\"initialValue\":1.00,\"valuedOn\":\"" + today + "\"}", token);
        JsonNode ticket = send(post("/support/user/" + user + "/ticket"), "{\"subject\":\"Ajuda\",\"message\":\"Texto\"}", token);
        notifications.save(new Notification("Tarefa vence hoje", owner));

        Map<String, String> ids = Map.of("project", project.path("id").asString(), "task", task.path("id").asString(),
            "tag", tag.path("id").asString(), "entry", entry.path("id").asString(), "ticket", ticket.path("id").asString(),
            "investment", investment.path("id").asString());
        JsonNode contract = json.readTree(Files.readString(Path.of("../../docs/contracts/openapi.json")));
        List<String> called = new ArrayList<>(), skipped = new ArrayList<>(), failures = new ArrayList<>();
        for (var route : contract.get("paths").properties()) {
            JsonNode operation = route.getValue().get("get");
            if (operation == null) continue;
            String path = resolve(route.getKey(), user, ids);
            if (path == null) { skipped.add(route.getKey()); continue; }
            var request = get(path).header("Authorization", token);
            for (JsonNode parameter : operation.path("parameters")) {
                if (!parameter.path("in").asString().equals("query") || !parameter.path("required").asBoolean()) continue;
                String name = parameter.path("name").asString();
                request.param(name, switch (name) {
                    case "kind" -> "completed";
                    case "email" -> owner.getEmail();
                    case "client" -> "codex";
                    default -> today;
                });
            }
            var response = mvc.perform(request).andReturn().getResponse();
            called.add(path + " " + response.getStatus());
            if (response.getStatus() >= 500) failures.add(path + " -> " + response.getStatus() + " " + response.getContentAsString());
        }
        System.out.println("open-in-view sweep: " + called.size() + " GET routes called, skipped " + skipped);
        assertThat(failures).isEmpty();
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
                case "id" -> template.startsWith("/user/") ? user
                    : template.startsWith("/project/") ? ids.get("project")
                    : template.startsWith("/task/") ? ids.get("task")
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

    private JsonNode send(MockHttpServletRequestBuilder request, String body, String token) throws Exception {
        var response = mvc.perform(request.header("Authorization", token).header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType("application/json").content(body)).andReturn().getResponse();
        assertThat(response.getStatus()).as(response.getContentAsString()).isBetween(200, 299);
        return json.readTree(response.getContentAsString());
    }
}
