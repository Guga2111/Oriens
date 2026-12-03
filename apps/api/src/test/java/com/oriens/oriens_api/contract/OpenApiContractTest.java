package com.oriens.oriens_api.contract;

import com.oriens.oriens_api.support.PostgresTest;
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
@PostgresTest
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-contract-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "file.upload-dir=${java.io.tmpdir}/oriens-contract-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-contract-project",
    "springdoc.api-docs.enabled=true",
    // Cookie session on (ADR 018), so the /auth routes are part of the contract before the cutover.
    "oriens.auth.session-enabled=true",
    // MCP on, so the /integrations/mcp management routes are part of the contract.
    "oriens.mcp.enabled=true", "oriens.mcp.issuer=https://oriens.example.invalid",
    "oriens.mcp.frontend=https://oriens.example.invalid",
    "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890",
    "oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
    "oriens.mcp.codex-redirects=http://127.0.0.1/callback", "oriens.mcp.claude-redirects=http://localhost:8765/callback"
})
@AutoConfigureMockMvc(addFilters = false)
class OpenApiContractTest {
    static final Path CONTRACT = ContractFile.path();

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired MockMvc mvc;
    @Autowired org.springframework.core.env.Environment environment;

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

    /**
     * springdoc names a schema after the simple class name (or @Schema(name)), so two Java types with the same name
     * silently share one schema and one of them is documented with the other's fields.
     */
    @Test
    void everySchemaNameBelongsToOneJavaType() throws Exception {
        var scanner = new org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new org.springframework.core.type.filter.AnnotationTypeFilter(org.springframework.web.bind.annotation.RestController.class));
        scanner.setEnvironment(environment); // MCP on, so its conditional controller is scanned too
        java.util.Map<String, java.util.Set<String>> owners = new java.util.TreeMap<>();
        java.util.Set<Class<?>> seen = new java.util.HashSet<>();
        for (var candidate : scanner.findCandidateComponents("com.oriens.oriens_api")) {
            Class<?> controller = Class.forName(candidate.getBeanClassName());
            for (var method : controller.getDeclaredMethods()) {
                if (!org.springframework.core.annotation.AnnotatedElementUtils.hasAnnotation(method, org.springframework.web.bind.annotation.RequestMapping.class)
                    || method.isAnnotationPresent(io.swagger.v3.oas.annotations.Hidden.class)) continue;
                collect(org.springframework.core.ResolvableType.forMethodReturnType(method), seen, owners);
                for (int i = 0; i < method.getParameterCount(); i++)
                    if (new org.springframework.core.MethodParameter(method, i).hasParameterAnnotation(org.springframework.web.bind.annotation.RequestBody.class))
                        collect(org.springframework.core.ResolvableType.forMethodParameter(method, i), seen, owners);
            }
        }
        assertThat(owners.entrySet().stream().filter(e -> e.getValue().size() > 1).map(Object::toString).toList()).isEmpty();
    }

    private static void collect(org.springframework.core.ResolvableType type, java.util.Set<Class<?>> seen,
                                java.util.Map<String, java.util.Set<String>> owners) {
        for (var generic : type.getGenerics()) collect(generic, seen, owners);
        Class<?> raw = type.resolve();
        if (raw == null) return;
        if (raw.isArray()) { collect(type.getComponentType(), seen, owners); return; }
        if (!raw.getName().startsWith("com.oriens.oriens_api") || !seen.add(raw)) return;
        var schema = raw.getAnnotation(io.swagger.v3.oas.annotations.media.Schema.class);
        String name = schema != null && !schema.name().isEmpty() ? schema.name() : raw.getSimpleName();
        owners.computeIfAbsent(name, n -> new java.util.TreeSet<>()).add(raw.getName());
        if (raw.isEnum()) return;
        if (raw.isSealed()) for (Class<?> sub : raw.getPermittedSubclasses()) collect(org.springframework.core.ResolvableType.forClass(sub), seen, owners);
        for (Class<?> c = raw; c != null && c != Object.class; c = c.getSuperclass())
            for (var field : c.getDeclaredFields())
                if (!java.lang.reflect.Modifier.isStatic(field.getModifiers())) collect(org.springframework.core.ResolvableType.forField(field, type), seen, owners);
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
