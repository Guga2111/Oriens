package com.oriens.oriens_api.security;

import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Task #173: the /oauth2/token pre-filter (single resource indicator) must let a CORS preflight reach the CORS
 * filter, so an allowed origin gets the preflight response and any other origin stays refused. Real token requests
 * keep the 400 invalid_target, and every answer keeps the anti-framing headers of task #155.
 */
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-preflight-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=jdbc:h2:mem:tokenpreflight;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop", "spring.task.scheduling.enabled=false",
    "file.upload-dir=${java.io.tmpdir}/oriens-preflight-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-preflight-project",
    "oriens.mcp.enabled=true", "oriens.mcp.issuer=https://oriens.example.invalid",
    "oriens.mcp.frontend=https://app.oriens.example.invalid",
    "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890",
    "oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
    "oriens.mcp.codex-redirects=http://127.0.0.1/callback", "oriens.mcp.claude-redirects=http://localhost:8765/callback"
})
@AutoConfigureMockMvc
class McpTokenPreflightTest {
    private static final String ALLOWED = "https://app.oriens.example.invalid";
    private static final ResultMatcher NO_FRAMING = result -> {
        header().string("X-Frame-Options", "DENY").match(result);
        header().string("Content-Security-Policy", "frame-ancestors 'none'").match(result);
    };

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;

    @Test
    void allowedOriginGetsThePreflightResponse() throws Exception {
        mvc.perform(options("/oauth2/token").header("Origin", ALLOWED)
                .header("Access-Control-Request-Method", "POST").header("Access-Control-Request-Headers", "content-type"))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", ALLOWED))
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"))
            .andExpect(NO_FRAMING);
    }

    @Test
    void otherOriginsStayRefused() throws Exception {
        mvc.perform(options("/oauth2/token").header("Origin", "https://evil.example.invalid")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isForbidden())
            .andExpect(header().doesNotExist("Access-Control-Allow-Origin"))
            .andExpect(NO_FRAMING);
    }

    @Test
    void tokenRequestsStillNeedTheSingleResourceIndicator() throws Exception {
        mvc.perform(post("/oauth2/token").header("Origin", ALLOWED).contentType("application/x-www-form-urlencoded")
                .param("client_id", "oriens-codex").param("grant_type", "authorization_code"))
            .andExpect(status().isBadRequest()).andExpect(content().json("{\"error\":\"invalid_target\"}")).andExpect(NO_FRAMING);
        // A plain OPTIONS without the preflight headers is not a CORS preflight and keeps the old answer.
        mvc.perform(options("/oauth2/token"))
            .andExpect(status().isBadRequest()).andExpect(content().json("{\"error\":\"invalid_target\"}")).andExpect(NO_FRAMING);
    }
}
