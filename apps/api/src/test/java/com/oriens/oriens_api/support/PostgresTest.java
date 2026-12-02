package com.oriens.oriens_api.support;

import java.lang.annotation.*;

/**
 * Runs a Spring test against its own empty PostgreSQL database (TestDatabase), with the schema built by Flyway.
 * Each annotated class gets a separate database, as each class had under the old scripts/postgres-tests.sh.
 *
 * <p>Limits: the datasource and {@code spring.jpa.hibernate.ddl-auto=validate} come first among the property
 * sources, so a test cannot override them. The context closes after the class through a default
 * TestExecutionListener; a class that declares {@code @TestExecutionListeners} must keep
 * {@code mergeMode = MERGE_WITH_DEFAULTS} or it loses that and keeps its context (and fixed ports) open.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@Inherited
public @interface PostgresTest {}
