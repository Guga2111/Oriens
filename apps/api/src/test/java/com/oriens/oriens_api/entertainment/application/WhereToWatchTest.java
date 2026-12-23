package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.WatchOffer;
import com.oriens.oriens_api.entertainment.domain.WatchOptions;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class WhereToWatchTest {
    private static final ExternalRef REF = new ExternalRef("fake-video", "movie:1");

    private final AtomicLong nanos = new AtomicLong();
    private final FakeCatalogProvider source = new FakeCatalogProvider("fake-video").withWatchOptions("movie:1",
        new WatchOptions(null, List.of(new WatchOffer(WatchOffer.Kind.SUBSCRIPTION, List.of("Netflix")))));
    private final WhereToWatch watch = new WhereToWatch(null, null, null, null, nanos::get);

    @Test
    void offersAreCachedFor24Hours() {
        assertThat(watch.fetch(source, REF).offers()).hasSize(1);
        nanos.addAndGet(Duration.ofHours(24).minusSeconds(1).toNanos());
        watch.fetch(source, REF);
        assertThat(source.watchCalls).hasValue(1);

        nanos.addAndGet(Duration.ofSeconds(2).toNanos());
        watch.fetch(source, REF);
        assertThat(source.watchCalls).hasValue(2);
    }

    @Test
    void aFailureIs503CalledOnceAndNeverCached() {
        source.failing(FakeCatalogProvider.down());
        assertThatThrownBy(() -> watch.fetch(source, REF))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
        assertThat(source.watchCalls).as("no retry loop").hasValue(1);

        source.failing(null);
        assertThat(watch.fetch(source, REF).offers()).hasSize(1);
    }
}
