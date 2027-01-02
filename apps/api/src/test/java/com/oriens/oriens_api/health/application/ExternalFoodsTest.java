package com.oriens.oriens_api.health.application;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Task #325: how long a search waits for the external source and what it keeps of it. */
@ExtendWith(OutputCaptureExtension.class)
class ExternalFoodsTest {
    private final AtomicInteger calls = new AtomicInteger();
    private final AtomicLong now = new AtomicLong();
    private final FoodSnapshots snapshots = mock(FoodSnapshots.class);
    private ExternalFoods external;

    @AfterEach
    void close() { external.close(); }

    @Test
    void aSlowSourceIsNotAwaitedButItsAnswerServesTheNextSearch() {
        CountDownLatch slow = new CountDownLatch(1);
        with(Duration.ofMillis(50), query -> { slow.await(); return List.of(); });
        assertThat(ask("arroz")).isEmpty();
        slow.countDown();
        await().atMost(Duration.ofSeconds(5)).until(() -> ask("arroz").isPresent());
        assertThat(ask("ARROZ")).as("in any case").contains(List.of(7L));
        assertThat(calls).hasValue(1);
    }

    @Test
    void theSameWordsAtTheSameTimeMakeOneCall() {
        CountDownLatch slow = new CountDownLatch(1);
        with(Duration.ofSeconds(10), query -> { slow.await(); return List.of(); });
        List<CompletableFuture<List<Long>>> asked = List.of(external.search("arroz"), external.search("arroz"), external.search("arroz"));
        slow.countDown();
        assertThat(asked).allSatisfy(answer -> assertThat(external.await(answer)).contains(List.of(7L)));
        assertThat(calls).hasValue(1);
    }

    @Test
    void anAnswerIsKeptForAnHour() {
        with(Duration.ofSeconds(10), query -> List.of());
        ask("arroz");
        now.addAndGet(ExternalFoods.CACHE_TTL.toNanos() - 1);
        ask("arroz");
        assertThat(calls).hasValue(1);
        now.addAndGet(2);
        ask("arroz");
        assertThat(calls).hasValue(2);
    }

    @Test
    void aFailureIsNotKeptAndTheLogNeverHasTheWords(CapturedOutput output) {
        with(Duration.ofSeconds(10), query -> { throw calls.get() == 1 ? new FoodSourceException("The source answered 503") : new IllegalStateException(query); });
        assertThat(ask("segredo")).isEmpty();
        await().atMost(Duration.ofSeconds(5)).until(() -> { ask("segredo"); return calls.get() >= 2; });
        assertThat(output).contains("The source answered 503", "IllegalStateException").doesNotContain("segredo");
    }

    @Test
    void withoutASourceNothingIsFound() {
        external = new ExternalFoods(null, snapshots, Duration.ofSeconds(10), now::get);
        assertThat(ask("arroz")).isEmpty();
        verifyNoInteractions(snapshots);
    }

    private interface Source { List<FoodCatalogProvider.Product> answer(String query) throws Exception; }

    private void with(Duration wait, Source source) {
        when(snapshots.store(any())).thenReturn(List.of(7L));
        external = new ExternalFoods(query -> {
            calls.incrementAndGet();
            try { return source.answer(query); }
            catch (RuntimeException e) { throw e; }
            catch (Exception e) { throw new IllegalStateException(e); }
        }, snapshots, wait, now::get);
    }

    private Optional<List<Long>> ask(String query) { return external.await(external.search(query)); }
}
