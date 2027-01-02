package com.oriens.oriens_api.service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

/**
 * Temporary links to the private files of an account: whoever has one reads that file, without a session, for five
 * minutes. The kind of file is part of what is signed, so a link of one kind never opens another.
 */
public final class SignedLinks {
    private static final Duration LIFETIME = Duration.ofMinutes(5);
    private static final int MIN_SECRET_BYTES = 32;
    /** 32 bytes in Base64 without padding. */
    private static final int SIGNATURE_LENGTH = 43;

    private final String kind;
    private final SecretKeySpec key;
    private final Clock clock;

    public record Link(Instant expiresAt, String query) {}

    public SignedLinks(String kind, String secret, Clock clock) {
        byte[] bytes = secret == null || secret.isBlank() ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES)
            throw new IllegalArgumentException("ORIENS_ATTACHMENT_SIGNING_SECRET must contain at least 32 bytes");
        this.kind = kind;
        this.key = new SecretKeySpec(bytes, "HmacSHA256");
        this.clock = clock;
    }

    public Link issue(Long owner, String resource) {
        long expires = clock.instant().plus(LIFETIME).getEpochSecond();
        String signature = Base64.getUrlEncoder().withoutPadding().encodeToString(sign(owner, resource, expires));
        return new Link(Instant.ofEpochSecond(expires), "owner=" + owner + "&expires=" + expires + "&signature=" + signature);
    }

    /** Whether the link was issued here for this file and still stands. The caller must still look the file up by owner. */
    public boolean allows(Long owner, String resource, Long expires, String signature) {
        if (owner == null || expires == null || expires <= clock.instant().getEpochSecond()
                || signature == null || signature.length() != SIGNATURE_LENGTH) return false;
        try {
            return MessageDigest.isEqual(Base64.getUrlDecoder().decode(signature), sign(owner, resource, expires));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private byte[] sign(Long owner, String resource, long expires) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return mac.doFinal(("oriens:" + kind + ":v1:" + owner + ":" + resource + ":" + expires).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Cannot sign a link to a private file", e);
        }
    }
}
