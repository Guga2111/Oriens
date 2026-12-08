package com.oriens.oriens_api.entertainment.domain;

/**
 * Identity of an item at its source. {@code provider} is the adapter id; {@code externalId} is unique within that
 * provider, so an adapter that serves several kinds with overlapping ids (TMDB movies and series) encodes the kind
 * in it, such as {@code movie:550}. A client-sent id only holds letters, digits, {@code :}, {@code _} and {@code -}.
 */
public record ExternalRef(String provider, String externalId) {}
