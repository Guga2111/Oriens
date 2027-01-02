package com.oriens.oriens_api.health.application;

/**
 * Where the account is in the first steps. NOT_STARTED: never answered, so the invitation opens by itself. DISMISSED: it
 * was put off and does not open by itself again. COMPLETE: there are physical data and a plan.
 */
public enum HealthProfileStatus { NOT_STARTED, DISMISSED, COMPLETE }
