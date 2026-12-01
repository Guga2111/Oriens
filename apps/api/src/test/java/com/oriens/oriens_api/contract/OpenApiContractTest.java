package com.oriens.oriens_api.contract;

import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Keeps docs/contracts/openapi.json equal to the contract the API serves. A route, field or type change
 * fails here; the test rewrites the file so the diff can be reviewed and committed with the change.
 */
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-contract-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=jdbc:h2:mem:contractproof;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "file.upload-dir=${java.io.tmpdir}/oriens-contract-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-contract-project",
    "springdoc.api-docs.enabled=true",
    // MCP on, so the /integrations/mcp management routes are part of the contract.
    "oriens.mcp.enabled=true", "oriens.mcp.issuer=https://oriens.example.invalid",
    "oriens.mcp.frontend=https://oriens.example.invalid",
    "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890",
    "oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
    "oriens.mcp.codex-redirects=http://127.0.0.1/callback", "oriens.mcp.claude-redirects=http://localhost:8765/callback"
})
@AutoConfigureMockMvc(addFilters = false)
class OpenApiContractTest {
    static final Path CONTRACT = Path.of("../../docs/contracts/openapi.json");

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;

    @Test
    void committedContractMatchesTheServedContract() throws Exception {
        String served = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        var mapper = JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT)
            .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS).build();
        String expected = mapper.writeValueAsString(mapper.readTree(served)) + "\n";
        String committed = Files.exists(CONTRACT) ? Files.readString(CONTRACT) : "";
        if (!committed.equals(expected)) Files.writeString(CONTRACT, expected);
        assertThat(committed)
            .withFailMessage("docs/contracts/openapi.json estava desatualizado e foi regerado. Revise o diff e faça commit.")
            .isEqualTo(expected);
    }

    /** Generated clients name methods after operation ids, so they must be unique and not depend on scan order. */
    @Test
    void operationIdsAreUniqueAndNotNumbered() throws Exception {
        var ids = new ArrayList<String>();
        new ObjectMapper().readTree(Files.readString(CONTRACT)).get("paths")
            .forEach(item -> item.forEach(operation -> { if (operation.has("operationId")) ids.add(operation.get("operationId").asString()); }));
        assertThat(ids).doesNotHaveDuplicates().noneMatch(id -> id.matches(".*_\\d+"));
    }
}
