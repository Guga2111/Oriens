package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.*;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.IntFunction;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EpisodeGuideTest {
    private static final ExternalRef REF = new ExternalRef("fake-video", "tv:1");

    /** Answers each season with {@code answer}, counting the calls per season. */
    private static final class SeasonSource implements CatalogProvider {
        final Map<Integer, Integer> calls = new ConcurrentHashMap<>();
        IntFunction<List<EpisodeInfo>> answer;

        SeasonSource(IntFunction<List<EpisodeInfo>> answer) { this.answer = answer; }

        @Override public String id() { return REF.provider(); }
        @Override public List<CatalogItem> search(String query, Set<MediaType> types) { return List.of(); }
        @Override public Optional<CatalogItem> details(ExternalRef ref) { return Optional.empty(); }
        @Override public List<ReleaseInfo> releases(LocalDate from, LocalDate to, Set<MediaType> types) { return List.of(); }

        @Override public List<EpisodeInfo> episodes(ExternalRef ref, int season) {
            calls.merge(season, 1, Integer::sum);
            return answer.apply(season);
        }
    }

    private static List<EpisodeInfo> episodesOf(int season) {
        return List.of(new EpisodeInfo(season, 1, "Episódio da temporada " + season, null, 50));
    }

    private static EpisodeGuide guide(Duration timeout) {
        return new EpisodeGuide(null, null, null, null, Clock.systemUTC(), timeout);
    }

    @Test
    void fetchesTheMissingSeasonsInParallelAndCachesThem() {
        List<Integer> seasons = List.of(1, 2, 3, 4, 5, 6);
        // Every call waits until all six are running: one after the other, the first would never return.
        CountDownLatch allRunning = new CountDownLatch(seasons.size());
        SeasonSource source = new SeasonSource(season -> {
            allRunning.countDown();
            try {
                if (!allRunning.await(2, TimeUnit.SECONDS)) throw new IllegalStateException("seasons fetched one by one");
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
            }
            return episodesOf(season);
        });
        EpisodeGuide guide = guide(Duration.ofSeconds(5));

        Map<Integer, List<EpisodeInfo>> found = guide.fetch(source, REF, seasons);

        assertThat(found).containsOnlyKeys(seasons);
        assertThat(found.get(4)).extracting(EpisodeInfo::title).containsExactly("Episódio da temporada 4");
        guide.fetch(source, REF, seasons);
        assertThat(source.calls).containsOnlyKeys(seasons).allSatisfy((season, count) -> assertThat(count).isEqualTo(1));
    }

    @Test
    void aSlowSeasonAnswers503WithinTheDeadlineAndOnlyTheSeasonsThatAnsweredAreCached() throws InterruptedException {
        CountDownLatch release = new CountDownLatch(1);
        SeasonSource source = new SeasonSource(season -> {
            if (season == 2) {
                try {
                    release.await();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                throw new IllegalStateException("source timeout");
            }
            return episodesOf(season);
        });
        EpisodeGuide guide = guide(Duration.ofMillis(200));

        long start = System.nanoTime();
        assertThatThrownBy(() -> guide.fetch(source, REF, List.of(1, 2, 3)))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(2));
        release.countDown();

        source.answer = EpisodeGuideTest::episodesOf;
        assertThat(guide.fetch(source, REF, List.of(1, 2, 3))).containsOnlyKeys(1, 2, 3);
        // Seasons 1 and 3 came from the cache; only the failed season 2 was asked again.
        assertThat(source.calls).containsEntry(1, 1).containsEntry(2, 2).containsEntry(3, 1);
    }

    @Test
    void aFailingSeasonAnswers503AndIsNotCached() {
        SeasonSource source = new SeasonSource(season -> {
            if (season == 3) throw new CatalogSourceException("down");
            return episodesOf(season);
        });
        EpisodeGuide guide = guide(Duration.ofSeconds(5));

        assertThatThrownBy(() -> guide.fetch(source, REF, List.of(1, 3)))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));

        source.answer = EpisodeGuideTest::episodesOf;
        assertThat(guide.fetch(source, REF, List.of(1, 3))).containsOnlyKeys(1, 3);
        assertThat(source.calls).containsEntry(1, 1).containsEntry(3, 2);
    }
}
