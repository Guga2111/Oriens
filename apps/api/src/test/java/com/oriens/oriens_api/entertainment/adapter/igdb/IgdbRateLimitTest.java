package com.oriens.oriens_api.entertainment.adapter.igdb;

import com.oriens.oriens_api.entertainment.application.CatalogSourceException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** Task #227: IGDB's 4 requests per second and 8 open, enforced before any request leaves. */
class IgdbRateLimitTest {

    @Test
    void noMoreThanFourRequestsStartInAnyOneSecondWindow() throws Exception {
        IgdbRateLimit limit = new IgdbRateLimit();
        List<Long> starts = Collections.synchronizedList(new ArrayList<>());
        try (ExecutorService burst = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<Integer>> calls = new ArrayList<>();
            for (int i = 0; i < 9; i++) calls.add(burst.submit(() -> limit.call(() -> { starts.add(System.nanoTime()); return 1; })));
            for (Future<Integer> call : calls) assertThat(call.get(10, TimeUnit.SECONDS)).isEqualTo(1);
        }

        List<Long> sorted = starts.stream().sorted().toList();
        Duration span = Duration.ofNanos(sorted.getLast() - sorted.getFirst());
        assertThat(span).as("9 requests at 4/s take two full windows").isGreaterThanOrEqualTo(Duration.ofMillis(1_990));
        for (int i = 0; i + IgdbRateLimit.PER_SECOND < sorted.size(); i++)
            assertThat(Duration.ofNanos(sorted.get(i + IgdbRateLimit.PER_SECOND) - sorted.get(i))).isGreaterThan(Duration.ofMillis(990));
    }

    @Test
    void noMoreThanEightRequestsAreOpenAtOnce() throws Exception {
        IgdbRateLimit limit = new IgdbRateLimit(Duration.ofSeconds(10));
        AtomicInteger open = new AtomicInteger();
        AtomicInteger maxOpen = new AtomicInteger();
        CountDownLatch answer = new CountDownLatch(1);
        try (ExecutorService burst = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<Integer>> calls = new ArrayList<>();
            for (int i = 0; i < 12; i++)
                calls.add(burst.submit(() -> limit.call(() -> {
                    maxOpen.accumulateAndGet(open.incrementAndGet(), Math::max);
                    try {
                        answer.await(10, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    open.decrementAndGet();
                    return 1;
                })));
            Thread.sleep(2_500);
            assertThat(open.get()).as("two windows later, 8 started and the other 4 still wait").isEqualTo(IgdbRateLimit.OPEN);
            answer.countDown();
            for (Future<Integer> call : calls) assertThat(call.get(10, TimeUnit.SECONDS)).isEqualTo(1);
        }
        assertThat(maxOpen.get()).isEqualTo(IgdbRateLimit.OPEN);
    }

    @Test
    void aRequestThatCannotStartWithinTheWaitFailsAsASourceFailure() throws Exception {
        IgdbRateLimit limit = new IgdbRateLimit(Duration.ofMillis(300));
        AtomicInteger started = new AtomicInteger();
        List<Future<Integer>> calls = new ArrayList<>();
        try (ExecutorService burst = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 6; i++) calls.add(burst.submit(() -> limit.call(started::incrementAndGet)));
        }

        int failed = 0;
        for (Future<Integer> call : calls) {
            try {
                call.get();
            } catch (ExecutionException e) {
                assertThat(e.getCause()).isInstanceOf(CatalogSourceException.class);
                failed++;
            }
        }
        assertThat(started.get()).isEqualTo(IgdbRateLimit.PER_SECOND);
        assertThat(failed).isEqualTo(2);
    }
}
