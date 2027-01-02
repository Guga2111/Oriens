package com.oriens.oriens_api.auth;

import com.oriens.oriens_api.OriensApiApplication;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.embeddable.UserPreferences;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.mcp.McpProperties;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.web.server.servlet.context.ServletWebServerApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.AopTestUtils;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Oriens #196 (PR3, ADR 018): cookie session over real Tomcat and PostgreSQL 17 with the prod profile, so the
 * cookies carry their production names and attributes and X-Forwarded-For from loopback sets the client IP.
 */
@ActiveProfiles("prod")
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    SessionAuthPostgresTest.ATTACHMENTS_PROPERTY,
    "management.server.port=0",
    "file.upload-dir=${java.io.tmpdir}/oriens-session-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-session-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-session-tasks",
    "oriens.auth.login-limit-per-ip=6", "oriens.auth.login-limit-per-email=3",
    "oriens.mcp.enabled=true", "oriens.mcp.issuer=https://oriens.example.invalid",
    "oriens.mcp.frontend=https://oriens.example.invalid",
    "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890",
    "oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
    "oriens.mcp.codex-redirects=http://127.0.0.1/callback", "oriens.mcp.claude-redirects=http://localhost:8765/callback"
})
class SessionAuthPostgresTest {
    static final String ATTACHMENTS_PROPERTY = "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-session-attachment-0123456789-abcdefghijklmnop";
    static final String SESSION = "__Host-ORIENS_SESSION";
    static final String XSRF = "__Host-XSRF-TOKEN";
    static final String PASSWORD = "synthetic-password";
    private static final AtomicInteger NEXT_IP = new AtomicInteger(1);

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;

    @LocalServerPort int port;
    @Autowired JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired BCryptPasswordEncoder encoder;
    @Autowired WebSessions sessions;
    @Autowired McpProperties mcp;
    @Autowired Environment environment;

    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeEach
    void freshLimits() {
        db.update("DELETE FROM mcp_rate_windows");
    }

    @Test
    void loginSetsHostOnlyCookiesRotatesSessionAndCsrfAndStoresOnlyJson() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = new Browser();

        var csrf = browser.send("GET", "/api/v1/auth/csrf", null, false);
        assertThat(csrf.statusCode()).isEqualTo(200);
        assertThat(csrf.body()).isEqualTo("{\"registrationEnabled\":false}");
        assertThat(csrf.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(setCookie(csrf, XSRF)).contains("Path=/", "Secure", "SameSite=Lax").doesNotContain("HttpOnly", "Domain");
        String csrfBefore = browser.cookies.get(XSRF);

        assertThat(browser.send("POST", "/api/v1/auth/login", credentials(owner, PASSWORD), false).statusCode()).isEqualTo(403);
        assertThat(rows(owner)).isZero();

        var login = browser.send("POST", "/api/v1/auth/login", credentials(owner, PASSWORD), true);
        assertThat(login.statusCode()).isEqualTo(200);
        assertThat(login.body()).contains("\"email\":\"" + owner.getEmail() + "\"", "\"role\":\"USER\"");
        assertThat(login.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(setCookie(login, SESSION)).contains("Path=/", "Secure", "HttpOnly", "SameSite=Lax").doesNotContain("Domain", "Max-Age");
        assertThat(browser.cookies.get(XSRF)).isNotBlank().isNotEqualTo(csrfBefore);

        String first = sessionId(browser);
        assertThat(db.queryForObject("SELECT principal_name FROM spring_session WHERE session_id = ?", String.class, first))
            .isEqualTo(owner.getId().toString());
        List<byte[]> attributes = db.queryForList("SELECT a.attribute_bytes FROM spring_session_attributes a "
            + "JOIN spring_session s ON s.primary_id = a.session_primary_id WHERE s.session_id = ?", byte[].class, first);
        assertThat(attributes).hasSize(2).allSatisfy(bytes -> {
            assertThat(bytes[0]).isEqualTo((byte) '{');
            assertThat(new String(bytes, StandardCharsets.UTF_8)).doesNotContain("password", "role");
        });

        var me = browser.send("GET", "/api/v1/auth/me", null, false);
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("\"id\":" + owner.getId());
        assertThat(me.headers().firstValue("Cache-Control")).contains("no-store");

        // Logging in again never keeps the session id the browser came with (fixation).
        assertThat(browser.send("POST", "/api/v1/auth/login", credentials(owner, PASSWORD), true).statusCode()).isEqualTo(200);
        assertThat(sessionId(browser)).isNotEqualTo(first);
        assertThat(db.queryForObject("SELECT count(*) FROM spring_session WHERE session_id = ?", Integer.class, first)).isZero();
        assertThat(rows(owner)).isEqualTo(1);
    }

    @Test
    void unknownEmailAndWrongPasswordGetTheSameGeneric401() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = new Browser();
        browser.send("GET", "/api/v1/auth/csrf", null, false);

        var unknown = browser.send("POST", "/api/v1/auth/login", json("ghost-" + UUID.randomUUID() + "@example.invalid", PASSWORD), true);
        var wrong = browser.send("POST", "/api/v1/auth/login", credentials(owner, "wrong-password"), true);

        for (var response : List.of(unknown, wrong)) {
            assertThat(response.statusCode()).isEqualTo(401);
            assertThat(response.body()).contains("\"code\":\"UNAUTHENTICATED\"", "\"detail\":\"E-mail ou senha inválidos.\"");
            assertThat(response.headers().allValues("Set-Cookie")).noneMatch(cookie -> cookie.startsWith(SESSION));
        }
        assertThat(rows(owner)).isZero();
    }

    @Test
    void loginIsLimitedPerNormalizedEmailAndPerClientIp() throws Exception {
        awayFromMinuteBoundary();
        User owner = user(UserRole.USER);
        Browser browser = new Browser();
        browser.send("GET", "/api/v1/auth/csrf", null, false);
        // Both prefixes count in the same window.
        for (int attempt = 0; attempt < 3; attempt++) {
            assertThat(browser.send("POST", "/api/v1/auth/login", credentials(owner, "wrong-password"), true).statusCode()).isEqualTo(401);
        }
        Browser elsewhere = new Browser();
        elsewhere.send("GET", "/api/v1/auth/csrf", null, false);
        var limited = elsewhere.send("POST", "/api/v1/auth/login", json("  " + owner.getEmail().toUpperCase(Locale.ROOT), PASSWORD), true);
        assertThat(limited.statusCode()).isEqualTo(429);
        assertThat(limited.body()).contains("\"code\":\"RATE_LIMITED\"");
        assertThat(Long.parseLong(limited.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 60L);
        assertThat(rows(owner)).isZero();

        Browser busy = new Browser();
        busy.send("GET", "/api/v1/auth/csrf", null, false);
        for (int attempt = 0; attempt < 6; attempt++) {
            assertThat(busy.send("POST", "/api/v1/auth/login", json("ghost-" + attempt + "@example.invalid", PASSWORD), true).statusCode()).isEqualTo(401);
        }
        assertThat(busy.send("POST", "/api/v1/auth/login", json("ghost-7@example.invalid", PASSWORD), true).statusCode()).isEqualTo(429);
        assertThat(elsewhere.send("POST", "/api/v1/auth/login", json("ghost-8@example.invalid", PASSWORD), true).statusCode()).isEqualTo(401);
        assertThat(db.queryForList("SELECT bucket FROM mcp_rate_windows", String.class))
            .allMatch(bucket -> bucket.matches("auth:login:(ip|email):[0-9a-f]{64}"));
    }

    @Test
    void cookieMutationsNeedTheCsrfHeaderAndTheJwtLoginIsGone() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);
        String phone = "{\"phoneNumber\":\"+5581999990000\"}";

        var forged = browser.send("PATCH", "/api/v1/user/" + owner.getId(), phone, false);
        assertThat(forged.statusCode()).isEqualTo(403);
        assertThat(forged.body()).contains("\"code\":\"FORBIDDEN\"");
        assertThat(browser.send("PATCH", "/api/v1/user/" + owner.getId(), phone, true).statusCode()).isEqualTo(200);

        // PR5 cutover: a Bearer header authenticates nothing and the token login no longer exists.
        var bearer = http.send(HttpRequest.newBuilder(uri("/api/v1/user/" + owner.getId()))
                .header("Authorization", "Bearer eyJhbGciOiJIUzUxMiJ9.e30.synthetic").GET().build(),
            HttpResponse.BodyHandlers.ofString());
        assertThat(bearer.statusCode()).isEqualTo(401);
        var tokenLogin = browser.send("POST", "/authenticate", credentials(owner, PASSWORD), true);
        assertThat(tokenLogin.statusCode()).isNotEqualTo(200);
        assertThat(tokenLogin.headers().firstValue("Authorization")).isEmpty();
    }

    @Test
    void roleIsReadFromTheDatabaseOnEveryRequest() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);
        assertThat(browser.send("GET", "/api/v1/user/admin/all-users", null, false).statusCode()).isEqualTo(403);

        db.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", owner.getId());
        assertThat(browser.send("GET", "/api/v1/user/admin/all-users", null, false).statusCode()).isEqualTo(200);
    }

    @Test
    void roleChangeEndsEverySessionOfTheTarget() throws Exception {
        Browser admin = loggedIn(user(UserRole.ADMIN));
        User target = user(UserRole.USER);
        Browser laptop = loggedIn(target);
        Browser phone = loggedIn(target);
        assertThat(rows(target)).isEqualTo(2);

        var change = admin.send("PATCH", "/api/v1/user/admin/" + target.getId() + "/role/admin", null, true);
        assertThat(change.statusCode()).isEqualTo(200);

        assertThat(rows(target)).isZero();
        assertThat(laptop.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(401);
        assertThat(phone.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(401);
        assertThat(admin.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(200);
    }

    @Test
    void deletingTheAccountEndsEverySessionAndExpiresTheCookieWithItsAttributes() throws Exception {
        User owner = user(UserRole.USER);
        Browser laptop = loggedIn(owner);
        Browser phone = loggedIn(owner);

        var delete = laptop.send("DELETE", "/api/v1/user/" + owner.getId(), null, true);

        assertThat(delete.statusCode()).isEqualTo(204);
        assertExpired(setCookie(delete, SESSION));
        assertThat(rows(owner)).isZero();
        assertThat(phone.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(401);
    }

    @Test
    void logoutNeedsCsrfEndsEverySessionAndExpiresTheCookie() throws Exception {
        User owner = user(UserRole.USER);
        Browser laptop = loggedIn(owner);
        Browser phone = loggedIn(owner);
        String csrfBefore = laptop.cookies.get(XSRF);

        assertThat(laptop.send("POST", "/api/v1/auth/logout", null, false).statusCode()).isEqualTo(403);
        // A Bearer header does not lift CSRF on the routes that act on the session cookie (Iorweth, PR #130).
        assertThat(laptop.sendWithHeader("POST", "/api/v1/auth/logout", null, "Authorization", "Bearer forged").statusCode()).isEqualTo(403);
        assertThat(laptop.sendWithHeader("POST", "/api/v1/auth/login", credentials(owner, PASSWORD), "Authorization", "Bearer forged").statusCode())
            .isEqualTo(403);
        assertThat(rows(owner)).isEqualTo(2);

        var logout = laptop.send("POST", "/api/v1/auth/logout", null, true);
        assertThat(logout.statusCode()).isEqualTo(204);
        assertThat(logout.headers().firstValue("Cache-Control")).contains("no-store");
        assertExpired(setCookie(logout, SESSION));
        assertThat(laptop.cookies.get(XSRF)).isNotEqualTo(csrfBefore);
        assertThat(rows(owner)).isZero();
        assertThat(phone.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(401);
    }

    @Test
    void sixteenHoursIdleEndsTheSessionAndDeletesTheRow() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);

        shiftActivity(browser, Duration.ofHours(15));
        assertThat(browser.send("GET", "/api/v1/auth/me", null, false).statusCode()).isEqualTo(200);

        shiftActivity(browser, Duration.ofHours(16).plusMinutes(1));
        var expired = browser.send("GET", "/api/v1/auth/me", null, false);
        assertThat(expired.statusCode()).isEqualTo(401);
        assertThat(rows(owner)).isZero();
    }

    @Test
    void sevenDaysAfterLoginTheSessionEndsEvenWhenActive() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);
        db.update("UPDATE spring_session SET creation_time = creation_time - ? WHERE session_id = ?",
            Duration.ofDays(7).toMillis(), sessionId(browser));

        var expired = browser.send("GET", "/api/v1/auth/me", null, false);

        assertThat(expired.statusCode()).isEqualTo(401);
        assertExpired(setCookie(expired, SESSION));
        assertThat(rows(owner)).isZero();
    }

    @Test
    void cleanupDeletesIdleAndOverageSessionsOnly() {
        long now = System.currentTimeMillis();
        String idle = insertSession(now - 1000, now - 1);
        String overage = insertSession(now - Duration.ofDays(7).toMillis() - 1000, now + 60_000);
        String valid = insertSession(now - 1000, now + 60_000);
        // Another instance may hold the lock: the proxy would then skip the call, so the cleanup itself runs on the
        // target, lock held or not. ShedLock stores UTC times.
        db.update("""
            INSERT INTO shedlock (name, lock_until, locked_at, locked_by) VALUES ('web-session-cleanup', timezone('utc', now()) + interval '1 minute', timezone('utc', now()), 'other')
            ON CONFLICT (name) DO UPDATE SET lock_until = EXCLUDED.lock_until, locked_at = EXCLUDED.locked_at, locked_by = EXCLUDED.locked_by""");

        try {
            AopTestUtils.<WebSessions>getUltimateTargetObject(sessions).cleanUp();

            assertThat(db.queryForList("SELECT primary_id FROM spring_session WHERE primary_id IN (?, ?, ?)", String.class, idle, overage, valid))
                .containsExactly(valid);
        } finally {
            db.update("UPDATE shedlock SET lock_until = timezone('utc', now()) WHERE name = 'web-session-cleanup'");
        }
    }

    @Test
    void sessionCookieIsIgnoredByOAuthAndMcpProtocolRoutes() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);
        String id = sessionId(browser);
        Thread.sleep(5);
        var me = browser.send("GET", "/api/v1/auth/me", null, false);
        assertThat(me.statusCode()).isEqualTo(200);
        // Authenticated requests keep the session id and the CSRF token: only login and logout rotate them.
        assertThat(me.headers().allValues("Set-Cookie")).isEmpty();
        assertThat(sessionId(browser)).isEqualTo(id);
        long touched = lastAccess(id);
        Thread.sleep(5);

        var authorize = browser.send("GET", authorizePath(), null, false);
        assertThat(authorize.statusCode()).isEqualTo(302);
        assertThat(authorize.headers().firstValue("Location")).get().asString()
            .startsWith("https://oriens.example.invalid/config?mcpFlow=");
        assertThat(authorize.headers().allValues("Set-Cookie")).anyMatch(cookie -> cookie.startsWith("oriens_mcp_browser_"))
            .noneMatch(cookie -> cookie.startsWith(SESSION));

        var mcpCall = browser.send("POST", "/mcp", "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}", true);
        assertThat(mcpCall.statusCode()).isEqualTo(401);
        assertThat(mcpCall.headers().firstValue("WWW-Authenticate")).get().asString().startsWith("Bearer resource_metadata=");
        assertThat(browser.send("GET", "/.well-known/oauth-protected-resource/mcp", null, false).statusCode()).isEqualTo(200);

        assertThat(lastAccess(id)).isEqualTo(touched);
        assertThat(rows(owner)).isEqualTo(1);
    }

    @Test
    void sessionSurvivesARestartBecauseItLivesInPostgres() throws Exception {
        User owner = user(UserRole.USER);
        Browser browser = loggedIn(owner);

        try (var restarted = (ServletWebServerApplicationContext) new SpringApplicationBuilder(OriensApiApplication.class)
                .profiles("prod").run(restartArguments())) {
            int otherPort = restarted.getWebServer().getPort();
            var me = http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + otherPort + "/api/v1/auth/me"))
                    .header("Cookie", SESSION + "=" + browser.cookies.get(SESSION)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
            assertThat(me.statusCode()).isEqualTo(200);
            assertThat(me.body()).contains("\"id\":" + owner.getId());
        }
    }

    /** A second, independent instance on the same database, configured from the command line like production. */
    private String[] restartArguments() {
        // No JWT_SECRET: the API never reads it (Oriens #196, PR6).
        List<String> arguments = new ArrayList<>(List.of("--" + ATTACHMENTS_PROPERTY, "--server.port=0",
            "--management.server.port=0"));
        for (String name : List.of("spring.datasource.url", "spring.datasource.username", "spring.datasource.password",
                "file.upload-dir", "file.upload-project-dir", "file.upload-task-dir")) {
            arguments.add("--" + name + "=" + environment.getProperty(name));
        }
        return arguments.toArray(String[]::new);
    }

    private final class Browser {
        final String ip = "198.51.100." + NEXT_IP.getAndIncrement() % 250;
        final Map<String, String> cookies = new LinkedHashMap<>();

        HttpResponse<String> send(String method, String path, String json, boolean csrf) throws Exception {
            return sendWithHeader(method, path, json, csrf ? "X-XSRF-TOKEN" : null, csrf ? cookies.get(XSRF) : null);
        }

        HttpResponse<String> sendWithHeader(String method, String path, String json, String header, String value) throws Exception {
            var request = HttpRequest.newBuilder(uri(path)).header("X-Forwarded-For", ip)
                .method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
            if (json != null) request.header("Content-Type", "application/json");
            if (!cookies.isEmpty()) request.header("Cookie", cookies.entrySet().stream()
                .map(cookie -> cookie.getKey() + "=" + cookie.getValue()).collect(Collectors.joining("; ")));
            if (header != null) request.header(header, value);
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            for (String cookie : response.headers().allValues("Set-Cookie")) {
                String[] pair = cookie.split(";", 2)[0].split("=", 2);
                if (cookie.contains("Max-Age=0")) cookies.remove(pair[0]);
                else cookies.put(pair[0], pair[1]);
            }
            return response;
        }
    }

    private Browser loggedIn(User user) throws Exception {
        Browser browser = new Browser();
        browser.send("GET", "/api/v1/auth/csrf", null, false);
        assertThat(browser.send("POST", "/api/v1/auth/login", credentials(user, PASSWORD), true).statusCode()).isEqualTo(200);
        return browser;
    }

    private User user(UserRole role) {
        User user = new User();
        user.setName("Sessão sintética");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword(encoder.encode(PASSWORD));
        user.setRole(role);
        user.setUserPreferences(new UserPreferences(true, true, "light", null));
        return users.save(user);
    }

    private static String credentials(User user, String password) {
        return json(user.getEmail(), password);
    }

    private static String json(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }

    private int rows(User user) {
        return db.queryForObject("SELECT count(*) FROM spring_session WHERE principal_name = ?", Integer.class, user.getId().toString());
    }

    private static String sessionId(Browser browser) {
        return new String(Base64.getDecoder().decode(browser.cookies.get(SESSION)), StandardCharsets.UTF_8);
    }

    private long lastAccess(String sessionId) {
        return db.queryForObject("SELECT last_access_time FROM spring_session WHERE session_id = ?", Long.class, sessionId);
    }

    private void shiftActivity(Browser browser, Duration idle) {
        long now = System.currentTimeMillis();
        db.update("UPDATE spring_session SET last_access_time = ?, expiry_time = ? + max_inactive_interval * 1000::bigint WHERE session_id = ?",
            now - idle.toMillis(), now - idle.toMillis(), sessionId(browser));
    }

    private String insertSession(long created, long expiry) {
        String id = UUID.randomUUID().toString();
        db.update("INSERT INTO spring_session (primary_id, session_id, creation_time, last_access_time, max_inactive_interval, expiry_time) "
            + "VALUES (?, ?, ?, ?, 57600, ?)", id, UUID.randomUUID().toString(), created, created, expiry);
        return id;
    }

    private static String setCookie(HttpResponse<String> response, String name) {
        return response.headers().allValues("Set-Cookie").stream().filter(cookie -> cookie.startsWith(name + "="))
            .reduce((first, last) -> last).orElseThrow(() -> new AssertionError("No Set-Cookie for " + name));
    }

    private static void assertExpired(String cookie) {
        assertThat(cookie).startsWith(SESSION + "=;").contains("Max-Age=0", "Path=/", "Secure", "HttpOnly", "SameSite=Lax")
            .doesNotContain("Domain");
    }

    private String authorizePath() throws Exception {
        String verifier = UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", "");
        String challenge = Base64.getUrlEncoder().withoutPadding()
            .encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        Map<String, String> query = new LinkedHashMap<>();
        query.put("response_type", "code");
        query.put("client_id", "oriens-codex");
        query.put("redirect_uri", "http://127.0.0.1:54321/callback");
        query.put("scope", "mcp:context projects:read");
        query.put("state", "synthetic-state");
        query.put("resource", mcp.resource());
        query.put("code_challenge", challenge);
        query.put("code_challenge_method", "S256");
        return "/oauth2/authorize?" + query.entrySet().stream()
            .map(entry -> entry.getKey() + "=" + URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8))
            .collect(Collectors.joining("&"));
    }

    /** Both limits use one-minute windows: start the burst with time left in the current one. */
    private static void awayFromMinuteBoundary() throws InterruptedException {
        long second = Instant.now().getEpochSecond() % 60;
        if (second > 45) Thread.sleep((61 - second) * 1000);
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }
}
