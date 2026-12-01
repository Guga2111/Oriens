package com.oriens.oriens_api.support;

import java.lang.annotation.*;

/**
 * Runs a Spring test against its own empty PostgreSQL database (TestDatabase), with the schema built by Flyway.
 * Each annotated class gets a separate database, as each class had under the old scripts/postgres-tests.sh.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@Inherited
public @interface PostgresTest {}
