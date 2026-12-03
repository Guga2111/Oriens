package com.oriens.oriens_api.events;

/** The account's role changed or the account was deleted: every web session of the user must end (ADR 018). */
public record UserAccessChangedEvent(Long userId) {}
