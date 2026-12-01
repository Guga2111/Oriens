package com.oriens.oriens_api.configuration;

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
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.util.List;

/** Contract metadata. The login is a security filter, so springdoc cannot find it and it is described here. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "springdoc.api-docs.enabled", havingValue = "true")
public class OpenApiConfiguration {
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
            .path("/authenticate", new PathItem().post(login));
    }
}
