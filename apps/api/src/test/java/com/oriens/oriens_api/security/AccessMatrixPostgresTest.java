package com.oriens.oriens_api.security;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.PostgresTest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.MethodParameter;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import static com.oriens.oriens_api.security.ApiPrefix.V1;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Who reaches each controller route at /api/v1, the only prefix that answers (ADR 023). Every route has a line in access-matrix.tsv; a route without one fails here, so its access is always a decision:
 * public (no session), session (any signed-in user), admin (ROLE_ADMIN) or denied (nobody).
 * Requests go through a real Tomcat with placeholder ids, so past the access rules they end in 2xx, 4xx or 503.
 */
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "management.server.port=0", "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-matrix-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-matrix-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-matrix-task",
    "oriens.auth.registration-enabled=true", "oriens.cors.allowed-origins=https://oriens.example.invalid",
    "oriens.mcp.enabled=true", "oriens.mcp.issuer=https://oriens.example.invalid", "oriens.mcp.frontend=https://oriens.example.invalid",
    "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890",
    "oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
    "oriens.mcp.codex-redirects=http://127.0.0.1/callback", "oriens.mcp.claude-redirects=http://localhost:8765/callback"
})
class AccessMatrixPostgresTest {
    private static final String PASSWORD = "synthetic-password";
    private static final DefaultParameterNameDiscoverer NAMES = new DefaultParameterNameDiscoverer();
    private static final Set<String> READS = Set.of("GET", "HEAD", "OPTIONS");

    /** Controllers of the application that ran since the last clear. */
    private static final Set<String> reached = ConcurrentHashMap.newKeySet();

    @TestConfiguration(proxyBeanMethods = false)
    static class ReachedControllers implements WebMvcConfigurer {
        @Override
        public void addInterceptors(InterceptorRegistry registry) {
            registry.addInterceptor(new HandlerInterceptor() {
                @Override
                public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                    if (handler instanceof HandlerMethod method && method.getBeanType().getName().startsWith("com.oriens."))
                        reached.add(method.getBeanType().getSimpleName());
                    return true;
                }
            });
        }
    }

    @LocalServerPort int port;
    @Autowired @Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping mappings;
    @Autowired UserRepository users;
    @Autowired BCryptPasswordEncoder encoder;
    private final HttpClient http = HttpClient.newHttpClient();

    record Route(String method, String path, HandlerMethod handler) {
        String key() { return method + " " + path; }

        boolean metadata() { return path.startsWith("/.well-known/"); }

        /** Where the route answers. RFC 9728 fixes the metadata path at the root. */
        String prefix() { return metadata() ? "" : V1; }
    }

    /** Status without CSRF token, without session, as USER and as ADMIN. */
    record Seen(int noCsrf, int anonymous, int user, int admin) {}

    /** What the routes that depend on configuration answer here, over the committed file. */
    Map<String, String> overrides() throws Exception { return Map.of(); }

    @Test
    void everyRouteAppliesItsDeclaredAccess() throws Exception {
        Map<String, String> expected = declared(), overrides = overrides();
        List<Route> routes = routes();
        overrides.keySet().stream().filter(key -> overrides.get(key).equals("absent")).map(key -> key.split(" "))
            .forEach(parts -> routes.add(new Route(parts[0], parts[1], null)));
        assertThat(routes.stream().map(Route::key).toList())
            .as("routes and access-matrix.tsv: declare who may call each new route").containsExactlyInAnyOrderElementsOf(expected.keySet());
        expected.putAll(overrides);

        HttpLogin anonymous = HttpLogin.anonymous(http, base()), user = signIn(UserRole.USER), admin = signIn(UserRole.ADMIN);
        List<String> report = new ArrayList<>(), wrong = new ArrayList<>();
        for (Route route : routes) {
            String access = expected.get(route.key());
            String uri = route.prefix() + fill(route);
            // Signed-in calls to a public route prove nothing here, and POST /auth/logout would end the sessions.
            boolean open = access.equals("public");
            Seen seen = new Seen(status(route.method(), uri, null), status(route.method(), uri, anonymous),
                open ? 0 : status(route.method(), uri, user), open ? 0 : status(route.method(), uri, admin));
            report.add("%-8s %-70s %s".formatted(access, route.key(), seen));
            if (!allowed(access, READS.contains(route.method()), seen)) wrong.add(access + " expected: " + route.key() + " " + seen);
        }
        Files.write(Path.of("target", getClass().getSimpleName() + ".txt"), report);
        assertThat(wrong).isEmpty();
    }

    /**
     * The paths from before /api/v1, plain and disguised, called by an administrator with a CSRF token: the access rules
     * let such a call through, so only the missing route stops it. A 404 alone could come from a controller that did not
     * find the placeholder id, so the interceptor says which ones ran.
     */
    @Test
    void noOldPathReachesAController() throws Exception {
        HttpLogin admin = signIn(UserRole.ADMIN);
        reached.clear();
        status("GET", V1 + "/auth/me", admin);
        assertThat(reached).as("the interceptor sees what reaches a controller").containsExactly("AuthController");
        reached.clear();
        List<String> wrong = new ArrayList<>();
        for (Route route : routes()) {
            if (route.metadata()) continue;
            for (String prefix : List.of("", "/api", "/api/api", "/api" + V1, "/api/v2", "/", "/api/", "/%61pi", "/api/%2e", "/api%2F", "/api;v=1",
                    "/api/v1/..", V1 + V1, "/mcp/../api", "/profile-pictures/..", "/profile-pictures/../api")) {
                String uri = prefix + fill(route);
                int signedIn = status(route.method(), uri, admin), anonymous = status(route.method(), uri, null);
                // The firewall refuses a disguised path before the session, so that answer may be 401 even when signed in.
                if (signedIn != 404 && signedIn != 400 && signedIn != 401) wrong.add("administrator " + signedIn + " " + route.method() + " " + uri);
                if (anonymous != 401 && anonymous != 403 && anonymous != 400) wrong.add("anonymous " + anonymous + " " + route.method() + " " + uri);
            }
        }
        assertThat(wrong).isEmpty();
        assertThat(reached).as("controllers reached outside " + V1).isEmpty();
    }

    /** The handler answers 410, so any other status means that the denyAll rule or the firewall stopped the request. */
    @Test
    void disguisedPathsNeverReachADeniedRoute() throws Exception {
        HttpLogin admin = signIn(UserRole.ADMIN);
        for (String path : List.of("/user/init-admin", "/user/init-admin/", "/user/init-admin;x=1", "/user;x=1/init-admin", "//user/init-admin",
                "/%75ser/init-admin", "/user/init%2Dadmin", "/user%2Finit-admin", "/x/../user/init-admin", "/./user/init-admin", V1 + "/user/init-admin"))
            for (String prefix : List.of("", V1, "/api/%761", "/mcp/..", "/v3/.."))
                assertThat(status("POST", prefix + path, admin)).as(prefix + path).isIn(400, 401, 403, 404);
    }

    @Test
    void protocolsAndPicturesStayOutsideThePrefix() throws Exception {
        HttpLogin user = signIn(UserRole.USER);
        for (String path : List.of("/mcp", "/oauth2/authorize", "/.well-known/oauth-protected-resource", "/profile-pictures/1.png",
                "/projects-pictures/1.png", "/actuator/health", "/v3/api-docs")) {
            assertThat(status("GET", V1 + path, null)).as(path).isEqualTo(401);
            assertThat(status("GET", V1 + path, user)).as(path).isEqualTo(404);
        }
        assertThat(status("GET", "/profile-pictures/1.png", null)).isEqualTo(404);
        assertThat(status("GET", "/projects-pictures/1.png", null)).isEqualTo(404);
    }

    private static boolean allowed(String access, boolean read, Seen seen) {
        if (access.equals("absent")) return seen.noCsrf == 404 && seen.anonymous == 404 && seen.user == 404 && seen.admin == 404;
        if (!read && seen.noCsrf != 403) return false;
        return switch (access) {
            case "public" -> !refused(seen.anonymous);
            case "session" -> seen.anonymous == 401 && !refused(seen.user) && !refused(seen.admin);
            case "admin" -> seen.anonymous == 401 && seen.user == 403 && !refused(seen.admin);
            case "denied" -> seen.anonymous == 401 && seen.user == 403 && seen.admin == 403;
            default -> throw new IllegalArgumentException(access);
        };
    }

    private static boolean refused(int status) { return status == 401 || status == 403 || status >= 500 && status != 503; }

    /** Controller routes by their path without the prefix, which only protocol metadata may lack. */
    private List<Route> routes() {
        List<Route> routes = new ArrayList<>();
        mappings.getHandlerMethods().forEach((info, handler) -> {
            if (!handler.getBeanType().getName().startsWith("com.oriens.")) return;
            for (String pattern : info.getPatternValues()) {
                assertThat(pattern).as("controllers answer under " + V1).matches(V1 + "/.+|/\\.well-known/.+");
                String path = pattern.startsWith(V1) ? pattern.substring(V1.length()) : pattern;
                assertThat(info.getMethodsCondition().getMethods()).as(path + " names its HTTP methods").isNotEmpty();
                for (var method : info.getMethodsCondition().getMethods()) routes.add(new Route(method.name(), path, handler));
            }
        });
        return routes;
    }

    static Map<String, String> declared() throws Exception {
        Map<String, String> declared = new TreeMap<>();
        try (var file = AccessMatrixPostgresTest.class.getResourceAsStream("/access-matrix.tsv")) {
            new String(file.readAllBytes(), StandardCharsets.UTF_8).lines().filter(line -> !line.isBlank() && !line.startsWith("#")).forEach(line -> {
                String[] parts = line.trim().split("\\s+", 2);
                declared.put(parts[1], parts[0]);
            });
        }
        return declared;
    }

    /** The route with a value of the right type in every path variable and required parameter, so access rules decide the answer. */
    private static String fill(Route route) {
        String path = route.path();
        List<String> query = new ArrayList<>();
        for (MethodParameter parameter : route.handler() == null ? new MethodParameter[0] : route.handler().getMethodParameters()) {
            parameter.initParameterNameDiscovery(NAMES);
            RequestParam param = parameter.getParameterAnnotation(RequestParam.class);
            if (parameter.hasParameterAnnotation(PathVariable.class))
                path = path.replace("{" + parameter.getParameterName() + "}", sample(parameter.getParameterType()));
            else if (param != null && param.required()) query.add(parameter.getParameterName() + "=" + sample(parameter.getParameterType()));
        }
        return path.replaceAll("\\{[^}]+}", "999999999") + (query.isEmpty() ? "" : "?" + String.join("&", query));
    }

    private static String sample(Class<?> type) {
        if (type.isEnum()) return type.getEnumConstants()[0].toString();
        if (type == UUID.class) return "00000000-0000-4000-8000-000000000000";
        if (type == LocalDate.class) return "2026-01-01";
        if (type == YearMonth.class) return "2026-01";
        return "999999999";
    }

    private int status(String method, String uri, HttpLogin login) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + uri)).header("Content-Type", "application/json").header("If-Match", "\"0\"")
            .header("Origin", "https://oriens.example.invalid") // the MCP consent also checks it
            .method(method, HttpRequest.BodyPublishers.ofString(READS.contains(method) ? "" : "{}"));
        if (login != null) login.apply(request);
        return http.send(request.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private String base() { return "http://127.0.0.1:" + port; }

    private HttpLogin signIn(UserRole role) throws Exception {
        User user = new User();
        user.setName("Matriz");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword(encoder.encode(PASSWORD));
        user.setRole(role);
        return HttpLogin.signIn(http, base(), users.save(user).getEmail(), PASSWORD);
    }
}
