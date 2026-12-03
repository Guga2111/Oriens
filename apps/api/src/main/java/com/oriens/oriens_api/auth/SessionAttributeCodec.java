package com.oriens.oriens_api.auth;

import org.springframework.core.convert.ConversionService;
import org.springframework.core.convert.support.GenericConversionService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Writes spring_session_attributes as JSON with a closed allowlist: a String (the principal-name index) or a
 * SessionPrincipal. Anything else fails on write, and an unknown or Java-serialized value fails on read, so no
 * ObjectInputStream ever runs on bytes from the database (ADR 018, Iorweth I4).
 */
final class SessionAttributeCodec {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private SessionAttributeCodec() {}

    static ConversionService conversionService() {
        GenericConversionService conversions = new GenericConversionService();
        conversions.addConverter(Object.class, byte[].class, SessionAttributeCodec::write);
        conversions.addConverter(byte[].class, Object.class, bytes -> read((byte[]) bytes));
        return conversions;
    }

    static byte[] write(Object value) {
        Map<String, Object> json = new LinkedHashMap<>();
        if (value instanceof String text) {
            json.put("type", "string");
            json.put("value", text);
        } else if (value instanceof SessionPrincipal principal) {
            json.put("type", "principal");
            json.put("userId", principal.userId());
            json.put("email", principal.email());
            json.put("createdAt", principal.createdAt().toString());
        } else {
            throw new IllegalArgumentException("Session attribute type not allowed: " + value.getClass().getName());
        }
        return JSON.writeValueAsBytes(json);
    }

    static Object read(byte[] bytes) {
        JsonNode json = JSON.readTree(new String(bytes, StandardCharsets.UTF_8));
        return switch (json.path("type").asString("")) {
            case "string" -> json.required("value").asString();
            case "principal" -> new SessionPrincipal(json.required("userId").asLong(), json.required("email").asString(),
                Instant.parse(json.required("createdAt").asString()));
            default -> throw new IllegalArgumentException("Session attribute type not allowed");
        };
    }
}
