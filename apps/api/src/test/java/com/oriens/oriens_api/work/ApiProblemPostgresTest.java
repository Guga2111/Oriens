package com.oriens.oriens_api.work;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

/**
 * The error contract (ADR 017) over a real Tomcat. MockMvc never dispatches to /error, so it cannot see a Spring
 * failure that leaves the MVC layer and comes back as the 401 of the security chain.
 */
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "spring.task.scheduling.enabled=false",
    "spring.servlet.multipart.max-file-size=2MB", "spring.servlet.multipart.max-request-size=3MB",
    "file.upload-dir=${java.io.tmpdir}/oriens-problem-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-problem-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-problem-tasks"
})
class ApiProblemPostgresTest {
    private static final String PASSWORD = "synthetic-password";
    private static final String JSON = "application/json";

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @LocalServerPort int port;
    @Autowired UserRepository users;
    @Autowired BCryptPasswordEncoder encoder;
    @Autowired ObjectMapper json;

    private final HttpClient http = HttpClient.newHttpClient();
    private User owner;
    private HttpLogin session;

    @BeforeEach
    void signIn() throws Exception {
        owner = createUser();
        session = HttpLogin.signIn(http, base(), owner.getEmail(), PASSWORD);
    }

    @Test
    void requestAndDomainFailuresKeepTheirStatusAndCode() throws Exception {
        expect(send("POST", "/api/v1/auth/login", "{", JSON), 400, "INVALID_REQUEST");
        expect(send("GET", "/api/v1/user/abc", null, null), 400, "INVALID_REQUEST");
        // This controller was missing from the list the handler used to have.
        expect(send("GET", "/api/v1/entertainment/summary?period=BAD", null, null), 400, "INVALID_REQUEST");
        expect(send("PUT", "/api/v1/task/1", "", null), 410, "CLIENT_UPGRADE_REQUIRED");

        long project = createProject();
        expect(send("DELETE", "/api/v1/project/" + project, null, null), 428, "PRECONDITION_REQUIRED");
        expect(send("DELETE", "/api/v1/project/" + project, null, null, "If-Match", "\"99\""), 409, "VERSION_CONFLICT");

        String tags = "/api/v1/financial/user/" + owner.getId() + "/tags";
        String tag = "{\"name\":\"Viagem\",\"color\":\"#112233\"}";
        assertThat(send("POST", tags, tag, JSON).statusCode()).isEqualTo(201);
        expect(send("POST", tags, tag, JSON), 422, "DOMAIN_VIOLATION");
    }

    @Test
    void aRefusedFieldIsNamedInErrors() throws Exception {
        for (String body : new String[] {"{}", "{\"phoneNumber\":\"abc\"}"}) {
            JsonNode problem = expect(send("PATCH", "/api/v1/user/" + owner.getId(), body, JSON), 400, "INVALID_REQUEST");
            assertThat(problem.get("errors")).hasSize(1);
            assertThat(problem.get("errors").get(0).get("field").asString()).isEqualTo("phoneNumber");
            assertThat(problem.get("errors").get(0).get("message")).isEqualTo(problem.get("detail"));
        }
    }

    @Test
    void theSecurityChainAnswersInTheSameFormat() throws Exception {
        HttpLogin signedIn = session;
        session = HttpLogin.anonymous(http, base());
        JsonNode anonymous = expect(send("GET", "/api/v1/auth/me", null, null), 401, "UNAUTHENTICATED");
        assertThat(anonymous.get("detail").asString()).isEqualTo("Entre novamente para continuar.");
        session = signedIn;
        expect(send("GET", "/api/v1/user/admin/all-users", null, null), 403, "FORBIDDEN");
        expect(send("POST", "/api/v1/user/init-admin", "", null), 403, "FORBIDDEN");
        // No CSRF token: refused by the filter, before any controller.
        JsonNode csrf = expect(http.send(HttpRequest.newBuilder(uri("/api/v1/auth/login")).header("Content-Type", JSON)
            .POST(HttpRequest.BodyPublishers.ofString("{}")).build(), HttpResponse.BodyHandlers.ofString()), 403, "FORBIDDEN");
        assertThat(csrf.get("detail").asString()).isEqualTo("Você não tem permissão para esta ação.");
    }

    @Test
    void springRequestFailuresNeitherBecome500NorLookLikeAnExpiredSession() throws Exception {
        expect(send("GET", "/no-such-route", null, null), 404, "NOT_FOUND");
        expect(send("GET", "/profile-pictures/missing.png", null, null, "Accept", "image/*"), 404, "NOT_FOUND");
        HttpResponse<String> method = send("DELETE", "/api/v1/auth/me", null, null);
        expect(method, 405, "METHOD_NOT_ALLOWED");
        assertThat(method.headers().firstValue("Allow")).hasValueSatisfying(allow -> assertThat(allow).contains("GET"));
        expect(send("GET", "/api/v1/auth/me", null, null, "Accept", "text/csv"), 406, "NOT_ACCEPTABLE");
        // Refused while choosing the handler, and while reading the body of a chosen one.
        expect(send("POST", "/api/v1/task/1/attachments?kind=IMAGE", "{}", JSON), 415, "UNSUPPORTED_MEDIA_TYPE");
        expect(send("POST", "/api/v1/auth/login", "a=b", "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
        expect(avatar(2_200_000), 413, "PAYLOAD_TOO_LARGE");
        expect(send("PUT", "/api/v1/user/" + owner.getId() + "/avatar", "garbage", "multipart/form-data"), 400, "INVALID_REQUEST");
    }

    /** Tomcat closes the connection of a refused large body, which cut a chunked error short. */
    @Test
    void aRefusedLargeUploadStillDeliversTheWholeError() throws Exception {
        String large = "P".repeat(8_000_000);
        expect(send("POST", "/api/v1/task/999999/attachments?kind=IMAGE", large, "application/octet-stream"), 404, "NOT_FOUND");
        session = HttpLogin.anonymous(http, base());
        expect(send("POST", "/api/v1/task/999999/attachments?kind=IMAGE", large, "application/octet-stream"), 401, "UNAUTHENTICATED");
    }

    @Test
    void anotherUsersResourceLooksLikeAMissingOne() throws Exception {
        long project = createProject();
        User other = createUser();
        session = HttpLogin.signIn(http, base(), other.getEmail(), PASSWORD);
        for (String[] pair : new String[][] {{"/api/v1/project/" + project, "/api/v1/project/999999"},
                {"/api/v1/user/" + owner.getId(), "/api/v1/user/999999"}}) {
            JsonNode foreign = expect(send("GET", pair[0], null, null), 404, "NOT_FOUND");
            JsonNode missing = expect(send("GET", pair[1], null, null), 404, "NOT_FOUND");
            assertThat(((ObjectNode) foreign).without("traceId")).isEqualTo(((ObjectNode) missing).without("traceId"));
        }
    }

    @Test
    void tooManyLoginsKeepRetryAfter() throws Exception {
        String body = "{\"email\":\"" + UUID.randomUUID() + "@example.invalid\",\"password\":\"wrong\"}";
        HttpResponse<String> last = send("POST", "/api/v1/auth/login", body, JSON);
        JsonNode refused = expect(last, 401, "UNAUTHENTICATED");
        assertThat(refused.get("detail").asString()).isEqualTo("E-mail ou senha inválidos.");
        // Two windows of the per-minute limit, in case the minute turns meanwhile.
        for (int i = 0; i < 21 && last.statusCode() == 401; i++) last = send("POST", "/api/v1/auth/login", body, JSON);
        expect(last, 429, "RATE_LIMITED");
        assertThat(Integer.parseInt(last.headers().firstValue("Retry-After").orElseThrow())).isBetween(1, 60);
    }

    @Test
    void aLockTimeoutIsTemporaryAndKeepsRetryAfter() throws Exception {
        doThrow(new CannotAcquireLockException("secret-lock-detail")).when(profileFiles).storeFile(any(), any());
        HttpResponse<String> response = avatar(3);
        expect(response, 503, "TEMPORARILY_UNAVAILABLE");
        assertThat(response.headers().firstValue("Retry-After")).contains("1");
        assertThat(response.body()).doesNotContain("secret-lock-detail");
    }

    @Test
    void aDefectHidesItsDetailAndIsTraceableInTheLog(CapturedOutput output) throws Exception {
        doThrow(new IOException("secret-path", new IllegalStateException("secret-cause"))).when(profileFiles).storeFile(any(), any());
        HttpResponse<String> response = avatar(3);
        JsonNode problem = expect(response, 500, "INTERNAL_ERROR");
        assertThat(problem.get("detail").asString()).isEqualTo("Não foi possível concluir a operação.");
        assertThat(response.body()).doesNotContain("secret", "Exception");
        assertThat(output.getAll()).contains("traceId=" + problem.get("traceId").asString(), "java.io.IOException",
            "java.lang.IllegalStateException", "UserController.uploadProfileAvatar").doesNotContain("secret-path", "secret-cause");
    }

    private JsonNode expect(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type")).contains("application/problem+json");
        JsonNode problem = json.readTree(response.body());
        assertThat(problem.propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code", "traceId", "errors");
        assertThat(problem.get("type").asString()).isEqualTo("about:blank");
        assertThat(problem.get("title").asString()).isNotBlank();
        assertThat(problem.get("status").asInt()).isEqualTo(status);
        assertThat(problem.get("code").asString()).isEqualTo(code);
        assertThat(problem.get("detail").asString()).isNotBlank();
        assertThat(response.headers().firstValue("X-Request-Id")).contains(problem.get("traceId").asString());
        return problem;
    }

    private HttpResponse<String> avatar(int bytes) throws Exception {
        return send("PUT", "/api/v1/user/" + owner.getId() + "/avatar", "--b\r\n"
            + "Content-Disposition: form-data; name=\"profileImage\"; filename=\"p.png\"\r\nContent-Type: image/png\r\n\r\n"
            + "P".repeat(bytes) + "\r\n--b--\r\n", "multipart/form-data; boundary=b");
    }

    private HttpResponse<String> send(String method, String path, String body, String contentType, String... headers) throws Exception {
        HttpRequest.Builder request = session.apply(HttpRequest.newBuilder(uri(path)));
        if (contentType != null) request.header("Content-Type", contentType);
        if (headers.length > 0) request.headers(headers);
        return http.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
            : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private long createProject() throws Exception {
        HttpResponse<String> created = send("POST", "/api/v1/project/user/" + owner.getId(), "{\"title\":\"Projeto\",\"mode\":\"SIMPLE\"}",
            JSON, "Idempotency-Key", UUID.randomUUID().toString());
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json.readTree(created.body()).get("id").asLong();
    }

    private User createUser() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword(encoder.encode(PASSWORD));
        user.setRole(UserRole.USER);
        user.setUserPreferences(new UserPreferences(true, true, "light", null));
        return users.save(user);
    }

    private URI uri(String path) {
        return URI.create(base() + path);
    }

    private String base() {
        return "http://127.0.0.1:" + port;
    }
}
