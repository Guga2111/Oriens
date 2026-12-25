package com.oriens.oriens_api.security;

import com.oriens.oriens_api.mcp.McpMetadataController;
import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.web.http.SessionRepositoryFilter;
import org.springframework.web.method.HandlerTypePredicate;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.stream.Stream;

/**
 * The public prefix of the REST API (ADR 021). Controllers declare their path without it and exist only under it, so
 * one set of access rules covers them. Clients from before the prefix call the same path without it: the filter
 * renames those requests before the session, Spring Security and MVC look at the path. Removing the old paths is
 * removing the filter.
 */
@Configuration(proxyBeanMethods = false)
public class ApiPrefix implements WebMvcConfigurer {
    public static final String V1 = "/api/v1";

    /** Everything else the application serves lives at the root: protocols, pictures, the dev contract and Actuator. */
    private static final String[] ROOT = {V1, "/mcp", "/oauth2", "/.well-known", "/profile-pictures", "/projects-pictures",
        "/v3", "/actuator"};

    @Override
    public void configurePathMatch(PathMatchConfigurer paths) {
        paths.addPathPrefix(V1, HandlerTypePredicate.forBasePackage("com.oriens.oriens_api")
            .and(controller -> controller != McpMetadataController.class));
    }

    @Bean
    FilterRegistrationBean<Filter> unprefixedApiPaths() {
        var registration = new FilterRegistrationBean<Filter>((request, response, chain) -> {
            var http = (HttpServletRequest) request;
            chain.doFilter(atRoot(http.getRequestURI()) ? request : new Prefixed(http), response);
        });
        registration.setName("unprefixedApiPaths");
        registration.setOrder(SessionRepositoryFilter.DEFAULT_ORDER - 1);
        return registration;
    }

    /** Compares the raw path. An encoded variant of a root path gets the prefix, where no route answers it. */
    private static boolean atRoot(String path) {
        return Stream.of(ROOT).anyMatch(root -> path.equals(root) || path.startsWith(root + "/"));
    }

    private static final class Prefixed extends HttpServletRequestWrapper {
        Prefixed(HttpServletRequest request) { super(request); }

        @Override
        public String getRequestURI() { return V1 + super.getRequestURI(); }

        @Override
        public String getServletPath() { return V1 + super.getServletPath(); }

        @Override
        public StringBuffer getRequestURL() {
            StringBuffer url = super.getRequestURL();
            return url.insert(url.length() - super.getRequestURI().length(), V1);
        }
    }
}
