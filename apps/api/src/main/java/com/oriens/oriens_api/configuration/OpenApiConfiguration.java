package com.oriens.oriens_api.configuration;

import com.oriens.oriens_api.exception.ApiProblem;
import com.oriens.oriens_api.security.SecurityConstants;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.headers.Header;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** Contract metadata: the SPA authenticates by the session cookie and echoes the CSRF cookie (ADR 018). */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "springdoc.api-docs.enabled", havingValue = "true")
public class OpenApiConfiguration {
    private static final String SESSION = "sessionCookie";

    /** Routes SecurityConfig and the MCP chain leave public. Keep in sync when a permitAll changes. */
    private static final Set<String> PUBLIC = Set.of("/auth/csrf", "/auth/login", "/auth/logout",
        SecurityConstants.REGISTER_PATH, "/task/attachments/content/{taskId}/{id}", "/.well-known/oauth-protected-resource",
        "/.well-known/oauth-protected-resource/mcp");

    @Bean
    OpenAPI oriensOpenApi() {
        // Production clients reach the API through nginx, which strips the /api prefix.
        return new OpenAPI().info(new Info().title("Oriens API").version("v0"))
            .servers(List.of(new Server().url("/api")))
            .schemaRequirement(SESSION, new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                .in(SecurityScheme.In.COOKIE).name("__Host-ORIENS_SESSION")
                .description("Sessão do login em /auth/login. Mutações também exigem o cabeçalho X-XSRF-TOKEN."))
            .addSecurityItem(new SecurityRequirement().addList(SESSION));
    }

    /** Ids from the handler, not springdoc's create_1, create_2..., which renumber when a method is added. */
    @Bean
    OperationCustomizer stableOperationIds() {
        return (operation, handler) -> operation.operationId(handler.getBeanType().getSimpleName() + "_" + handler.getMethod().getName());
    }

    /**
     * A handler mapped to several paths gets one id per path. springdoc numbers the extra ones (list_1); the shortest
     * path keeps the plain id and the others take the rest of their path as suffix (list_all).
     */
    @Bean
    OpenApiCustomizer sharedHandlerIds() {
        return openApi -> {
            Map<String, Map<String, Operation>> byId = new TreeMap<>();
            openApi.getPaths().forEach((path, item) -> item.readOperations().forEach(operation -> byId
                .computeIfAbsent(operation.getOperationId().replaceFirst("_\\d+$", ""), id -> new TreeMap<>()).put(path, operation)));
            byId.forEach((id, operations) -> {
                if (operations.size() < 2) return;
                String base = operations.keySet().stream().min(Comparator.comparingInt(String::length)).orElseThrow();
                operations.forEach((path, operation) -> {
                    if (path.equals(base)) operation.operationId(id);
                    else if (path.startsWith(base + "/")) operation.operationId(id + path.substring(base.length()).replaceAll("[^A-Za-z0-9]+", "_"));
                });
            });
        };
    }

    @Bean
    OpenApiCustomizer publicRoutes() {
        return openApi -> openApi.getPaths().forEach((path, item) -> {
            // Discovery documents live at the site root, outside the /api prefix.
            if (path.startsWith("/.well-known/")) item.servers(List.of(new Server().url("/")));
            if (PUBLIC.contains(path)) item.readOperations().forEach(operation -> operation.security(List.of()));
        });
    }

    /** Any route may answer any error, always with the body WorkExceptionHandler writes (ADR 017). */
    @Bean
    OpenApiCustomizer problemResponses() {
        return openApi -> {
            ModelConverters.getInstance(true).readAll(ApiProblem.class).forEach(openApi.getComponents()::addSchemas);
            openApi.getComponents().addResponses("Problem", new ApiResponse()
                .description("Erro em Problem Details. Trate o erro pelo campo code e mostre detail ao usuário.")
                .addHeaderObject("X-Request-Id", new Header().description("O mesmo valor de traceId.").schema(new StringSchema()))
                .content(new Content().addMediaType(MediaType.APPLICATION_PROBLEM_JSON_VALUE,
                    new io.swagger.v3.oas.models.media.MediaType().schema(new Schema<>().$ref("ApiProblem")))));
            openApi.getPaths().values().stream().flatMap(item -> item.readOperations().stream()).forEach(operation ->
                List.of("4XX", "5XX").forEach(range -> operation.getResponses().addApiResponse(range, new ApiResponse().$ref("Problem"))));
        };
    }
}
