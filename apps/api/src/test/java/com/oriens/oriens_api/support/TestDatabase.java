package com.oriens.oriens_api.support;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import javax.sql.DataSource;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * One PostgreSQL 17 server per test run (D33), started on first use: a Testcontainers container, or, on a machine
 * without Docker, the loopback server named by ORIENS_TEST_POSTGRES_URL (for example
 * jdbc:postgresql://127.0.0.1:55432/postgres). Each caller gets its own empty database on that server.
 */
public final class TestDatabase {
    /** Production runs PostgreSQL 17.6; pinned by the multi-arch index digest. */
    public static final String IMAGE =
        "postgres:17.6-alpine@sha256:ef257d85f76e48da1c64832459b59fcaba1a4dac97bf5d7450c77753542eee94";

    private static final AtomicInteger NEXT = new AtomicInteger();
    /** Keeps names unique across runs that share an external server. */
    private static final String RUN = Long.toString(ProcessHandle.current().pid(), 36);
    private static String server;
    private static String username;
    private static String password;

    private TestDatabase() {}

    public record Database(String url, String username, String password) {
        public DataSource dataSource() {
            return new DriverManagerDataSource(url, username, password);
        }
    }

    /** Creates an empty database named oriens_RUN_N_proof and returns how to reach it. */
    public static Database create() {
        start();
        String name = "oriens_" + RUN + "_" + NEXT.incrementAndGet() + "_proof";
        new JdbcTemplate(new DriverManagerDataSource(server + "postgres", username, password)).execute("CREATE DATABASE " + name);
        return new Database(server + name, username, password);
    }

    private static synchronized void start() {
        if (server != null) return;
        String external = System.getenv("ORIENS_TEST_POSTGRES_URL");
        if (external != null && !external.isBlank()) {
            if (!external.matches("jdbc:postgresql://(127\\.0\\.0\\.1|localhost):[0-9]+/postgres"))
                throw new IllegalStateException("ORIENS_TEST_POSTGRES_URL must be a loopback .../postgres URL");
            server = external.substring(0, external.length() - "postgres".length());
            username = env("ORIENS_TEST_POSTGRES_USER", "postgres");
            password = env("ORIENS_TEST_POSTGRES_PASSWORD", "");
            return;
        }
        var container = new PostgreSQLContainer(DockerImageName.parse(IMAGE).asCompatibleSubstituteFor("postgres"))
            .withUsername("postgres").withPassword("postgres")
            // Each test class keeps a small pool open; durability is irrelevant for a throwaway database.
            .withCommand("postgres", "-c", "max_connections=400", "-c", "fsync=off", "-c", "full_page_writes=off");
        container.start(); // Testcontainers' Ryuk removes it when the JVM exits.
        server = "jdbc:postgresql://" + container.getHost() + ":" + container.getMappedPort(5432) + "/";
        username = container.getUsername();
        password = container.getPassword();
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null ? fallback : value;
    }
}
