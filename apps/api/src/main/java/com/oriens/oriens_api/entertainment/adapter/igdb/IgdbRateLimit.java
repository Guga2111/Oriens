package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.application.CatalogSourceException;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * IGDB's limits on this side of the wire: at most 4 requests started in any one-second window and 8 open at once.
 * A semaphore holds the open slots and a sliding window of start times paces the starts. A call that cannot start
 * within 3 s (the search budget) fails as a {@link CatalogSourceException}, which the API answers as a controlled 503.
 */
final class IgdbRateLimit {
    static final int PER_SECOND = 4;
    static final int OPEN = 8;
    static final Duration MAX_WAIT = Duration.ofSeconds(3);
    private static final long WINDOW_NANOS = Duration.ofSeconds(1).toNanos();

    private final Semaphore open = new Semaphore(OPEN, true);
    private final ArrayDeque<Long> starts = new ArrayDeque<>();
    private final Duration maxWait;

    IgdbRateLimit() {
        this(MAX_WAIT);
    }

    IgdbRateLimit(Duration maxWait) {
        this.maxWait = maxWait;
    }

    <T> T call(Supplier<T> request) {
        long deadline = System.nanoTime() + maxWait.toNanos();
        try {
            if (!open.tryAcquire(maxWait.toNanos(), TimeUnit.NANOSECONDS)) throw busy();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw busy();
        }
        try {
            awaitStart(deadline);
            return request.get();
        } finally {
            open.release();
        }
    }

    private void awaitStart(long deadline) {
        while (true) {
            long wait;
            synchronized (starts) {
                long now = System.nanoTime();
                while (!starts.isEmpty() && now - starts.peekFirst() >= WINDOW_NANOS) starts.pollFirst();
                if (starts.size() < PER_SECOND) {
                    starts.addLast(now);
                    return;
                }
                wait = starts.peekFirst() + WINDOW_NANOS - now;
            }
            if (System.nanoTime() + wait - deadline > 0) throw busy();
            try {
                TimeUnit.NANOSECONDS.sleep(wait);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw busy();
            }
        }
    }

    private static CatalogSourceException busy() {
        return new CatalogSourceException("IGDB rate limit reached on this side");
    }
}
