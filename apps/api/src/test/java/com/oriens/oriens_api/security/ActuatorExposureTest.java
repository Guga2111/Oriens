package com.oriens.oriens_api.security;

import java.util.UUID;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.entity.enums.UserRole;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.PostgresTest;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/** Metrics are served only on the internal management port; the public port never returns them. */
// Tests disable metrics export by default; without this the Prometheus endpoint would not exist at all.
@AutoConfigureMetrics
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "management.server.port=0",
    "file.upload-dir=${java.io.tmpdir}/oriens-actuator-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-actuator-project"
})
class ActuatorExposureTest {
    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;

    @LocalServerPort int publicPort;
    @LocalManagementPort int managementPort;
    @Autowired UserRepository users;
    @Autowired BCryptPasswordEncoder encoder;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void managementPortServesPrometheusMetricsAndHealthWithoutUserToken() throws Exception {
        get(publicPort, "/api/v1/user/me", null); // produces at least one http.server.requests sample

        HttpResponse<String> metrics = get(managementPort, "/actuator/prometheus", null);
        assertThat(metrics.statusCode()).isEqualTo(200);
        assertThat(metrics.body())
            .contains("http_server_requests_seconds_bucket")
            .contains("application=\"oriens-api\"")
            .contains("jvm_memory_used_bytes")
            .contains("hikaricp_connections");

        assertThat(get(managementPort, "/actuator/health", null).statusCode()).isEqualTo(200);

        var readiness = get(managementPort, "/actuator/health/readiness", null);
        assertThat(readiness.statusCode()).isEqualTo(200);
        assertThat(readiness.body()).isEqualTo("{\"status\":\"UP\"}");
    }

    @Test
    void publicPortNeverServesMetricsEvenToAuthenticatedUsers() throws Exception {
        User user = new User();
        user.setName("Métricas");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword(encoder.encode("synthetic-password"));
        user.setRole(UserRole.USER);
        HttpLogin session = HttpLogin.signIn(http, "http://127.0.0.1:" + publicPort, users.save(user).getEmail(), "synthetic-password");

        HttpResponse<String> anonymous = get(publicPort, "/actuator/prometheus", null);
        HttpResponse<String> authenticated = get(publicPort, "/actuator/prometheus", session);

        assertThat(anonymous.statusCode()).isEqualTo(401);
        assertThat(authenticated.statusCode()).isNotEqualTo(200);
        assertThat(anonymous.body() + authenticated.body()).doesNotContain("jvm_memory_used_bytes");
        assertThat(get(publicPort, "/actuator/health", session).statusCode()).isNotEqualTo(200);
        assertThat(get(publicPort, "/actuator/health/readiness", session).statusCode()).isNotEqualTo(200);
    }

    @Test
    void managementPortServesNothingOutsideTheAllowList() throws Exception {
        for (String path : new String[] {"/actuator", "/actuator/env", "/actuator/beans", "/actuator/heapdump"}) {
            assertThat(get(managementPort, path, null).statusCode()).as(path).isNotEqualTo(200);
        }
    }

    private HttpResponse<String> get(int port, String path, HttpLogin session) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET();
        if (session != null) session.apply(request);
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
