package com.oriens.oriens_api.auth;

import java.time.Instant;

/**
 * The only account data a web session stores (ADR 018). Role and name are read from the database on every request,
 * so a role change applies at once and a stale session never grants more than the account has now.
 */
public record SessionPrincipal(long userId, String email, Instant createdAt) {
    public static final String ATTRIBUTE = "oriens.principal";
}
