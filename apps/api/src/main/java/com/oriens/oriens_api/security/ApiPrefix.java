package com.oriens.oriens_api.security;

import com.oriens.oriens_api.mcp.McpMetadataController;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerTypePredicate;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * The public prefix of the REST API (ADR 021 and 023). Controllers declare their path without it and exist only under
 * it. OAuth, MCP, its metadata, the pictures and Actuator stay at the root.
 */
@Configuration(proxyBeanMethods = false)
public class ApiPrefix implements WebMvcConfigurer {
    public static final String V1 = "/api/v1";

    @Override
    public void configurePathMatch(PathMatchConfigurer paths) {
        paths.addPathPrefix(V1, HandlerTypePredicate.forBasePackage("com.oriens.oriens_api")
            .and(controller -> controller != McpMetadataController.class));
    }
}
