package com.oriens.oriens_api.security;

import org.springframework.boot.test.context.SpringBootTest;

import java.util.Map;
import java.util.stream.Collectors;

/** The same routes with public sign-up and MCP off: sign-up is refused to everyone and the MCP routes do not exist. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "management.server.port=0", "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-matrix-profile", "file.upload-project-dir=${java.io.tmpdir}/oriens-matrix-project",
    "file.upload-task-dir=${java.io.tmpdir}/oriens-matrix-task",
    "oriens.auth.registration-enabled=false", "oriens.cors.allowed-origins=https://oriens.example.invalid", "oriens.mcp.enabled=false"
})
class RestrictedAccessMatrixPostgresTest extends AccessMatrixPostgresTest {
    @Override
    Map<String, String> overrides() throws Exception {
        Map<String, String> overrides = declared().keySet().stream()
            .filter(key -> key.contains(" /integrations/mcp/") || key.contains(" /.well-known/"))
            .collect(Collectors.toMap(key -> key, key -> "absent"));
        overrides.put("POST /user/register", "denied");
        return overrides;
    }
}
