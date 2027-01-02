package com.oriens.oriens_api.health.application;

/** A source of foods could not answer. The message is for logs: it must never carry what the person searched. */
public class FoodSourceException extends RuntimeException {
    public FoodSourceException(String message) { super(message); }
    public FoodSourceException(String message, Throwable cause) { super(message, cause); }
}
