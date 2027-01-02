package com.oriens.oriens_api.work;

import com.oriens.oriens_api.configuration.RequestId;
import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.domain.MediaType;
import com.oriens.oriens_api.entertainment.domain.ReleaseInfo;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.PostgresTest;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

/** ADR 024 with the production profile over a real Tomcat: JSON lines and one identifier per request. */
@ActiveProfiles("prod")
@ExtendWith(OutputCaptureExtension.class)
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "management.server.port=0",
    "server.tomcat.threads.max=1", // every request reuses the same thread
    "oriens.entertainment.providers.movie=fake-log",
    "file.upload-dir=${java.io.tmpdir}/oriens-log-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-log-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-log-tasks"
})
class RequestLogPostgresTest {
    private static final String PASSWORD = "synthetic-password";
    private static final AtomicReference<String> CATALOG_THREAD_ID = new AtomicReference<>();

    @TestConfiguration
    static class Setup {
        @Bean FakeCatalogProvider failingCatalog() {
            return new FakeCatalogProvider("fake-log") {
                @Override public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) {
                    CATALOG_THREAD_ID.set(MDC.get("traceId"));
                    throw FakeCatalogProvider.down();
                }
            };
        }

        /** Failures and asynchronous work outside Spring MVC, which only Tomcat sees. */
        @Bean FilterRegistrationBean<Filter> syntheticPaths() {
            Filter filter = (request, response, chain) -> {
                String path = ((HttpServletRequest) request).getRequestURI();
                if (path.equals("/synthetic/escape") && request.getDispatcherType() == DispatcherType.REQUEST)
                    throw new IllegalStateException("synthetic escape");
                if (!path.equals("/synthetic/async")) chain.doFilter(request, response);
                else if (request.getDispatcherType() == DispatcherType.ASYNC) response.getWriter().write(RequestId.current());
                else {
                    var async = request.startAsync();
                    Thread.ofVirtual().start(async::dispatch);
                }
            };
            var registration = new FilterRegistrationBean<>(filter);
            registration.setDispatcherTypes(EnumSet.allOf(DispatcherType.class));
            registration.setAsyncSupported(true);
            registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
            return registration;
        }
    }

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
        owner = new User();
        owner.setName("Pessoa");
        owner.setEmail(UUID.randomUUID() + "@example.invalid");
        owner.setPassword(encoder.encode(PASSWORD));
        owner.setRole(UserRole.USER);
        owner.setUserPreferences(new UserPreferences(true, true, "light", null));
        users.save(owner);
        session = HttpLogin.signIn(http, base(), owner.getEmail(), PASSWORD);
    }

    @Test
    void everyResponseCarriesItsOwnIdentifierAndIgnoresTheCallers() throws Exception {
        String forged = UUID.randomUUID().toString();
        Set<String> seen = new HashSet<>(Set.of(forged));
        for (var expected : List.of(
                expect(200, get("/api/v1/auth/me", session)),
                expect(401, get("/api/v1/auth/me", null)),
                expect(403, get("/api/v1/user/admin/all-users", session)),
                expect(403, HttpRequest.newBuilder(uri("/api/v1/auth/login")).POST(HttpRequest.BodyPublishers.ofString("{}"))), // no CSRF token
                expect(404, get("/no-such-route", session)),
                expect(404, get("/mcp", null)), // MCP is off: the protocol routes answer without a body
                expect(404, get("/oauth2/authorize", null)),
                expect(200, preflight("https://oriens.luisgosampaio.com")),
                expect(403, preflight("https://untrusted.example.invalid")))) {
            HttpResponse<String> response = send(expected.request().header("X-Request-Id", forged));
            assertThat(response.statusCode()).as(response.uri() + " " + response.body()).isEqualTo(expected.status());
            assertThat(seen.add(identifier(response))).as("new identifier for %s", response.uri()).isTrue();
            if (response.headers().firstValue("Content-Type").orElse("").contains("problem"))
                assertThat(json.readTree(response.body()).get("traceId").asString()).isEqualTo(identifier(response));
        }
    }

    @Test
    void aDefectIsOneJsonLineWithTheIdentifierAndNoPersonalData(CapturedOutput output) throws Exception {
        doThrow(new IOException(owner.getEmail() + " token=secret-token", new IllegalStateException("secret-cause")))
            .when(profileFiles).storeFile(any(), any());
        HttpResponse<String> response = send(session.apply(HttpRequest.newBuilder(
                uri("/api/v1/user/" + owner.getId() + "/avatar?hint=secret-query")))
            .header("Content-Type", "multipart/form-data; boundary=b")
            .PUT(HttpRequest.BodyPublishers.ofString("--b\r\nContent-Disposition: form-data; name=\"profileImage\"; "
                + "filename=\"p.png\"\r\nContent-Type: image/png\r\n\r\nPPP\r\n--b--\r\n")));
        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(json.readTree(response.body()).get("traceId").asString()).isEqualTo(identifier(response));

        List<JsonNode> lines = lines(output, identifier(response));
        assertThat(lines).hasSize(1);
        JsonNode line = lines.getFirst();
        assertThat(line.at("/log/level").asString()).isEqualTo("ERROR");
        assertThat(line.at("/log/logger").asString()).endsWith("WorkExceptionHandler");
        assertThat(line.at("/service/name").asString()).isEqualTo("oriens-api");
        assertThat(line.get("message").asString()).contains("API request failed", "code=INTERNAL_ERROR");
        assertThat(line.at("/error/stack_trace").asString())
            .contains("java.io.IOException", "java.lang.IllegalStateException", "\n").hasSizeLessThanOrEqualTo(8192);
        assertThat(output.getAll()).doesNotContain(owner.getEmail(), "secret-", PASSWORD, session.xsrf(), session.cookieHeader());
    }

    @Test
    void whatEscapesTheFiltersIsLoggedByTomcatUnderTheSameIdentifier(CapturedOutput output) throws Exception {
        HttpResponse<String> response = send(get("/synthetic/escape", session));
        assertThat(response.statusCode()).isGreaterThanOrEqualTo(400);
        assertThat(lines(output, identifier(response))).anySatisfy(line -> {
            assertThat(line.at("/log/level").asString()).isEqualTo("ERROR");
            assertThat(line.at("/error/type").asString()).isEqualTo("java.lang.IllegalStateException");
        });
    }

    @Test
    void anAsynchronousRequestKeepsItsIdentifierWhenItComesBack() throws Exception {
        HttpResponse<String> response = send(get("/synthetic/async", null));
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(identifier(response));
    }

    @Test
    void theCatalogRunsOnAnotherThreadUnderTheIdentifierOfTheRequest(CapturedOutput output) throws Exception {
        HttpResponse<String> response = send(get("/api/v1/entertainment/releases?month=2027-02&view=POPULAR&types=MOVIE", session));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(503);
        assertThat(CATALOG_THREAD_ID).hasValue(identifier(response));
        assertThat(lines(output, identifier(response))).anySatisfy(line -> {
            assertThat(line.at("/log/level").asString()).isEqualTo("WARN");
            assertThat(line.get("message").asString()).contains("Catalog releases failed provider=fake-log type=MOVIE");
        });
    }

    private record Expected(int status, HttpRequest.Builder request) {}

    private static Expected expect(int status, HttpRequest.Builder request) {
        return new Expected(status, request);
    }

    private HttpRequest.Builder get(String path, HttpLogin login) {
        HttpRequest.Builder request = HttpRequest.newBuilder(uri(path)).GET();
        return login == null ? request : login.apply(request);
    }

    private HttpRequest.Builder preflight(String origin) {
        return HttpRequest.newBuilder(uri("/api/v1/user/1")).method("OPTIONS", HttpRequest.BodyPublishers.noBody())
            .header("Origin", origin).header("Access-Control-Request-Method", "PATCH");
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String identifier(HttpResponse<?> response) {
        List<String> values = response.headers().allValues("X-Request-Id");
        assertThat(values).as("X-Request-Id of %s", response.uri()).hasSize(1);
        assertThat(UUID.fromString(values.getFirst())).hasToString(values.getFirst());
        return values.getFirst();
    }

    /** The lines of one request. Once the application starts to log, everything on stdout is JSON, one object per line. */
    private List<JsonNode> lines(CapturedOutput output, String id) {
        return output.getOut().lines().dropWhile(line -> !line.startsWith("{")).map(line -> json.readTree(line))
            .filter(line -> line.path("traceId").asString("").equals(id)).toList();
    }

    private URI uri(String path) {
        return URI.create(base() + path);
    }

    private String base() {
        return "http://127.0.0.1:" + port;
    }
}
