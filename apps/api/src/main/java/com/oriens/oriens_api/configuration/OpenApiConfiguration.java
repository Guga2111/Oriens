package com.oriens.oriens_api.configuration;

import com.oriens.oriens_api.security.SecurityConstants;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.headers.Header;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.RequestBody;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.util.List;
import java.util.Set;

/** Contract metadata. The login is a security filter, so springdoc cannot find it and it is described here. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "springdoc.api-docs.enabled", havingValue = "true")
public class OpenApiConfiguration {
    private static final String BEARER = "bearerAuth";

    /** Routes SecurityConfig and the MCP chain leave public. Keep in sync when a permitAll changes. */
    private static final Set<String> PUBLIC = Set.of("/authenticate", SecurityConstants.REGISTER_PATH,
        "/task/attachments/content/{taskId}/{id}", "/.well-known/oauth-protected-resource",
        "/.well-known/oauth-protected-resource/mcp");

    @Bean
    OpenAPI oriensOpenApi() {
        var credentials = new ObjectSchema().addProperty("email", new StringSchema()).addProperty("password", new StringSchema());
        credentials.setRequired(List.of("email", "password"));
        var login = new Operation().operationId("authenticate").addTagsItem("authentication")
            .requestBody(new RequestBody().required(true)
                .content(new Content().addMediaType("application/json", new MediaType().schema(credentials))))
            .responses(new ApiResponses()
                .addApiResponse("200", new ApiResponse().description("Token JWT no cabeçalho Authorization, no formato Bearer.")
                    .addHeaderObject("Authorization", new Header().schema(new StringSchema())))
                .addApiResponse("401", new ApiResponse().description("Credenciais inválidas.")));
        // Production clients reach the API through nginx, which strips the /api prefix.
        return new OpenAPI().info(new Info().title("Oriens API").version("v0"))
            .servers(List.of(new Server().url("/api")))
            .schemaRequirement(BEARER, new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT"))
            .addSecurityItem(new SecurityRequirement().addList(BEARER))
            .path("/authenticate", new PathItem().post(login));
    }

    /** Ids from the handler, not springdoc's create_1, create_2..., which renumber when a method is added. */
    @Bean
    OperationCustomizer stableOperationIds() {
        return (operation, handler) -> operation.operationId(handler.getBeanType().getSimpleName() + "_" + handler.getMethod().getName());
    }

    @Bean
    OpenApiCustomizer publicRoutes() {
        return openApi -> openApi.getPaths().forEach((path, item) -> {
            // Discovery documents live at the site root, outside the /api prefix.
            if (path.startsWith("/.well-known/")) item.servers(List.of(new Server().url("/")));
            if (PUBLIC.contains(path)) item.readOperations().forEach(operation -> operation.security(List.of()));
        });
    }
}
