package com.oriens.oriens_api.auth;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.ObjectOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SessionAttributeCodecTest {

    @Test
    void principalAndIndexRoundTripAsPlainJson() {
        var principal = new SessionPrincipal(7L, "owner@example.invalid", Instant.parse("2026-12-03T12:00:00Z"));

        byte[] stored = SessionAttributeCodec.write(principal);

        assertThat(new String(stored, StandardCharsets.UTF_8))
            .isEqualTo("{\"type\":\"principal\",\"userId\":7,\"email\":\"owner@example.invalid\",\"createdAt\":\"2026-12-03T12:00:00Z\"}");
        assertThat(SessionAttributeCodec.read(stored)).isEqualTo(principal);
        assertThat(SessionAttributeCodec.read(SessionAttributeCodec.write("7"))).isEqualTo("7");
    }

    @Test
    void typesOutsideTheAllowlistAreNeverWritten() {
        assertThatThrownBy(() -> SessionAttributeCodec.write(new ArrayList<>()))
            .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("java.util.ArrayList");
        assertThatThrownBy(() -> SessionAttributeCodec.write(42))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void unknownTypesAndJavaSerializedBytesAreRejectedOnRead() throws Exception {
        assertThatThrownBy(() -> SessionAttributeCodec.read("{\"type\":\"java.util.HashMap\"}".getBytes(StandardCharsets.UTF_8)))
            .isInstanceOf(IllegalArgumentException.class);

        var serialized = new ByteArrayOutputStream();
        try (var out = new ObjectOutputStream(serialized)) {
            out.writeObject(new ArrayList<>(java.util.List.of("payload")));
        }
        assertThat(serialized.toByteArray()[0]).isEqualTo((byte) 0xAC);
        assertThatThrownBy(() -> SessionAttributeCodec.read(serialized.toByteArray())).isInstanceOf(RuntimeException.class);
    }

    @Test
    void conversionServiceUsedBySpringSessionAppliesTheSameRules() {
        var conversions = SessionAttributeCodec.conversionService();
        byte[] bytes = conversions.convert("1", byte[].class);

        assertThat(conversions.convert(bytes, Object.class)).isEqualTo("1");
        assertThatThrownBy(() -> conversions.convert(new Object(), byte[].class)).hasRootCauseInstanceOf(IllegalArgumentException.class);
    }
}
