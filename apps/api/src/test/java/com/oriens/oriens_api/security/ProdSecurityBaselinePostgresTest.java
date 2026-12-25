package com.oriens.oriens_api.security;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.controller.UserController;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserCommands;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import org.apache.catalina.Valve;
import org.apache.catalina.valves.RemoteIpValve;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.tomcat.TomcatWebServer;
import org.springframework.boot.web.server.servlet.context.ServletWebServerApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Oriens #196 (PR2): verifies production profile defaults over PostgreSQL 17 and real embedded Tomcat:
 * Flyway V18 schema, D17 registration disabled, strict CORS, and Tomcat RemoteIpValve forwarded headers.
 */
@ActiveProfiles("prod")
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-prod-baseline-attachment-0123456789-abcdefghijklmnop",
    "management.server.port=0",
    "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-prod-baseline-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-prod-baseline-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-prod-baseline-tasks"
})
class ProdSecurityBaselinePostgresTest {
    static final String PASSWORD = "synthetic-password";
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;

    @LocalServerPort int port;
    @Autowired JdbcTemplate db;
    @Autowired Environment environment;
    @Autowired UserRepository users;
    @Autowired UserController userController;
    @Autowired BCryptPasswordEncoder encoder;
    @Autowired ServletWebServerApplicationContext webContext;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void migrationV18CreatesSpringSessionTablesWithCascadeAndDropsPasswordResetToken() {
        assertThat(environment.getProperty("spring.session.jdbc.initialize-schema")).isEqualTo("never");

        List<String> sessionTables = db.queryForList(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' "
                + "AND table_name IN ('spring_session', 'spring_session_attributes', 'password_reset_token') "
                + "ORDER BY table_name",
            String.class);
        assertThat(sessionTables).containsExactly("spring_session", "spring_session_attributes");

        Integer droppedSequences = db.queryForObject(
            "SELECT count(*) FROM information_schema.sequences WHERE sequence_schema = 'public' "
                + "AND sequence_name = 'password_reset_token_seq'",
            Integer.class);
        assertThat(droppedSequences).isZero();

        List<String> indexes = db.queryForList(
            "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'spring_session' ORDER BY indexname",
            String.class);
        assertThat(indexes).contains("spring_session_pk", "spring_session_ix1", "spring_session_ix2", "spring_session_ix3", "spring_session_ix4");

        String primaryId = UUID.randomUUID().toString();
        String sessionId = UUID.randomUUID().toString();
        db.update(
            "INSERT INTO spring_session (primary_id, session_id, creation_time, last_access_time, max_inactive_interval, expiry_time, principal_name) "
                + "VALUES (?, ?, 1000, 1000, 57600, 58600, ?)",
            primaryId, sessionId, "owner@example.invalid");
        db.update(
            "INSERT INTO spring_session_attributes (session_primary_id, attribute_name, attribute_bytes) VALUES (?, ?, ?)",
            primaryId, "principal", "{}".getBytes(StandardCharsets.UTF_8));

        assertThat(db.queryForObject("SELECT count(*) FROM spring_session_attributes WHERE session_primary_id = ?", Integer.class, primaryId))
            .isEqualTo(1);
        db.update("DELETE FROM spring_session WHERE primary_id = ?", primaryId);
        assertThat(db.queryForObject("SELECT count(*) FROM spring_session_attributes WHERE session_primary_id = ?", Integer.class, primaryId))
            .isZero();
    }

    @Test
    void registrationIsDisabledByDefaultInProduction() throws Exception {
        assertThat(environment.getProperty("oriens.auth.registration-enabled", Boolean.class)).isFalse();

        String email = "blocked-" + UUID.randomUUID() + "@example.invalid";
        String body = "{\"name\":\"Bloqueado\",\"email\":\"" + email + "\",\"password\":\"synthetic\"}";

        HttpResponse<String> anonymous = http.send(
            HttpLogin.anonymous(http, base()).apply(HttpRequest.newBuilder(uri("/api/v1/user/register")))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build(),
            HttpResponse.BodyHandlers.ofString());
        assertThat(anonymous.statusCode()).isEqualTo(401);

        User admin = createUser(UserRole.ADMIN);
        HttpResponse<String> authenticated = http.send(
            signIn(admin).apply(HttpRequest.newBuilder(uri("/api/v1/user/register")))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build(),
            HttpResponse.BodyHandlers.ofString());
        assertThat(authenticated.statusCode()).isEqualTo(403);
        assertThat(users.findByEmail(email)).isEmpty();

        // Defense in depth: direct controller invocation is also refused.
        assertThatThrownBy(() -> userController.saveUser(new UserCommands.Register("Bloqueado", email, "synthetic", null)))
            .isInstanceOf(WorkDomainException.class)
            .extracting(e -> ((WorkDomainException) e).getCode())
            .isEqualTo("FORBIDDEN");
    }

    @Test
    void prodCorsAllowsOnlyHttpsOriginAndExplicitHeaders() throws Exception {
        HttpResponse<String> allowed = preflight(
            "https://oriens.luisgosampaio.com",
            "Content-Type, X-XSRF-TOKEN, If-Match, Idempotency-Key, X-Project-Version, Accept, Authorization");
        assertThat(allowed.statusCode()).isEqualTo(200);
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin"))
            .contains("https://oriens.luisgosampaio.com");
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Credentials"))
            .contains("true");
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Headers"))
            .isPresent()
            .get().asString().doesNotContain("*");

        for (String disallowedOrigin : List.of("http://oriens.luisgosampaio.com", "http://localhost:5173")) {
            HttpResponse<String> rejected = preflight(disallowedOrigin, "Content-Type");
            assertThat(rejected.statusCode()).isEqualTo(403);
            assertThat(rejected.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
        }

        HttpResponse<String> disallowedHeader = preflight("https://oriens.luisgosampaio.com", "X-Unlisted-Header");
        assertThat(disallowedHeader.statusCode()).isEqualTo(403);
    }

    @Test
    void prodConfiguresTomcatRemoteIpValveForLoopbackAndDockerBridge() throws Exception {
        assertThat(environment.getProperty("server.request.header.forwarded.strategy")).isEqualTo("web-server");
        assertThat(environment.getProperty("server.tomcat.remoteip.internal-proxies"))
            .isEqualTo("127.0.0.1/32,::1/128,172.16.0.0/12");

        TomcatWebServer tomcat = (TomcatWebServer) webContext.getWebServer();
        Valve[] valves = tomcat.getTomcat().getEngine().getPipeline().getValves();
        RemoteIpValve remoteIpValve = Arrays.stream(valves)
            .filter(RemoteIpValve.class::isInstance)
            .map(RemoteIpValve.class::cast)
            .findFirst()
            .orElseThrow(() -> new AssertionError("Expected Tomcat RemoteIpValve to be registered"));

        assertThat(remoteIpValve.getInternalProxies()).contains("127.0.0.1/32", "::1/128", "172.16.0.0/12");
        assertThat(remoteIpValve.getInternalProxies()).doesNotContain("10.0.0.0", "192.168.0.0");
    }

    /** Oriens #185: the vhost serves the API under /api, so a picture URL without that prefix reaches the SPA. */
    @Test
    void uploadedPicturesGetHttpsUrlsUnderThePublicApiPrefix() throws Exception {
        User owner = createUser(UserRole.USER);
        when(profileFiles.storeFile(any(), eq(owner.getId()))).thenReturn("avatar.png");
        HttpResponse<String> avatar = upload(owner, "/api/v1/user/" + owner.getId() + "/avatar", "profileImage", 3);
        assertThat(avatar.statusCode()).isEqualTo(200);
        assertThat(avatar.body()).contains("\"https://127.0.0.1/api/profile-pictures/avatar.png\"");
        assertThat(users.findById(owner.getId()).orElseThrow().getProfileImageUrl())
            .isEqualTo("https://127.0.0.1/api/profile-pictures/avatar.png");

        long project = createProject(owner);
        when(projectFiles.storeFile(any(), eq(project))).thenReturn("cover.png");
        HttpResponse<String> cover = upload(owner, "/api/v1/project/" + project + "/picture", "projectImage", 3);
        assertThat(cover.statusCode()).isEqualTo(200);
        assertThat(cover.body()).contains("\"imageUrl\":\"https://127.0.0.1/api/projects-pictures/cover.png\"");
    }

    @Test
    void aPictureOfExactlyTheAdvertisedLimitFitsTheMultipartRequest() throws Exception {
        User owner = createUser(UserRole.USER);
        when(profileFiles.storeFile(any(), eq(owner.getId()))).thenReturn("avatar.png");
        assertThat(upload(owner, "/api/v1/user/" + owner.getId() + "/avatar", "profileImage", 2 * 1024 * 1024).statusCode()).isEqualTo(200);
    }

    @Test
    void cookieSessionIsTheOnlyLoginAndNeedsNoJwtSecret() throws Exception {
        assertThat(environment.getProperty("JWT_SECRET")).isNull();
        assertThat(webContext.getBeanNamesForType(com.oriens.oriens_api.auth.WebSessions.class)).hasSize(1);
        assertThat(webContext.containsBean("webSessionFilter")).isTrue();

        HttpResponse<String> csrf = http.send(HttpRequest.newBuilder(uri("/api/v1/auth/csrf")).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(csrf.statusCode()).isEqualTo(200);
        assertThat(csrf.headers().allValues("Set-Cookie")).anyMatch(cookie -> cookie.startsWith("__Host-XSRF-TOKEN="));

        User owner = createUser(UserRole.USER);
        HttpResponse<String> tokenLogin = http.send(HttpLogin.anonymous(http, base()).apply(HttpRequest.newBuilder(uri("/authenticate")))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + owner.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}")).build(),
            HttpResponse.BodyHandlers.ofString());
        assertThat(tokenLogin.statusCode()).isEqualTo(401);
        assertThat(tokenLogin.headers().firstValue("Authorization")).isEmpty();
    }

    /** A multipart PUT as Nginx forwards it: X-Forwarded-Proto from the trusted loopback proxy. */
    private HttpResponse<String> upload(User owner, String path, String field, int bytes) throws Exception {
        String boundary = "----oriensProdBoundary";
        String multipart = "--" + boundary + "\r\n"
            + "Content-Disposition: form-data; name=\"" + field + "\"; filename=\"picture.png\"\r\n"
            + "Content-Type: image/png\r\n\r\n"
            + "P".repeat(bytes) + "\r\n"
            + "--" + boundary + "--\r\n";
        return http.send(
            signIn(owner).apply(HttpRequest.newBuilder(uri(path)))
                .header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-For", "198.51.100.9, 203.0.113.10")
                .header("If-Match", "\"0\"")
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .PUT(HttpRequest.BodyPublishers.ofString(multipart))
                .build(),
            HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> preflight(String origin, String requestHeaders) throws Exception {
        return http.send(
            HttpRequest.newBuilder(uri("/api/v1/user/1"))
                .header("Origin", origin)
                .header("Access-Control-Request-Method", "PATCH")
                .header("Access-Control-Request-Headers", requestHeaders)
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                .build(),
            HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create(base() + path);
    }

    private String base() {
        return "http://127.0.0.1:" + port;
    }

    private HttpLogin signIn(User user) throws Exception {
        return HttpLogin.signIn(http, base(), user.getEmail(), PASSWORD);
    }

    private long createProject(User owner) throws Exception {
        HttpResponse<String> created = http.send(
            signIn(owner).apply(HttpRequest.newBuilder(uri("/api/v1/project/user/" + owner.getId())))
                .header("Content-Type", "application/json")
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .POST(HttpRequest.BodyPublishers.ofString("{\"title\":\"Capa\",\"mode\":\"SIMPLE\"}"))
                .build(),
            HttpResponse.BodyHandlers.ofString());
        assertThat(created.statusCode()).isEqualTo(201);
        return db.queryForObject("select id from project where user_id = ?", Long.class, owner.getId());
    }

    private User createUser(UserRole role) {
        User u = new User();
        u.setName("Prod Test");
        u.setEmail(UUID.randomUUID() + "@example.invalid");
        u.setPassword(encoder.encode(PASSWORD));
        u.setRole(role);
        u.setUserPreferences(new UserPreferences(true, true, "light", null));
        return users.save(u);
    }

}
