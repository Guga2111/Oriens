package com.oriens.oriens_api.configuration;

import org.slf4j.MDC;

import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;
import java.util.function.Supplier;

/**
 * The identifier of the current request (ADR 024). {@link RequestIdValve} creates it; it is the {@code traceId} of
 * every log line of the request and of its Problem Details, and the {@code X-Request-Id} of its response.
 */
public final class RequestId {
    static final String HEADER = "X-Request-Id";
    static final String MDC_KEY = "traceId";

    private RequestId() {}

    /** A new value when there is no request to name, such as an error on the management port or a scheduled job. */
    public static String current() {
        String id = MDC.get(MDC_KEY);
        return id == null ? UUID.randomUUID().toString() : id;
    }

    /** Runs the work under a request's identifier, on a thread that does not have it. */
    public static <T> T within(String id, Supplier<T> work) {
        try (var scope = MDC.putCloseable(MDC_KEY, id)) {
            return work.get();
        }
    }

    /** One virtual thread per task, each under the identifier of the request that submits it, if there is one. */
    public static ExecutorService newVirtualThreadExecutor() {
        ThreadFactory threads = Thread.ofVirtual().factory();
        // The executor asks for the thread on the caller's own thread, where the MDC still holds the identifier.
        return Executors.newThreadPerTaskExecutor(task -> threads.newThread(carried(task)));
    }

    private static Runnable carried(Runnable task) {
        String id = MDC.get(MDC_KEY);
        if (id == null) return task;
        return () -> {
            try (var scope = MDC.putCloseable(MDC_KEY, id)) {
                task.run();
            }
        };
    }
}
