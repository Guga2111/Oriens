package com.oriens.oriens_api.entertainment.application;

/**
 * A source could not answer (network, timeout, rate limit). The message is for logs and must never carry a
 * credential or a URL with one.
 */
public class CatalogSourceException extends RuntimeException {
    public CatalogSourceException(String message) { super(message); }
    public CatalogSourceException(String message, Throwable cause) { super(message, cause); }
}
