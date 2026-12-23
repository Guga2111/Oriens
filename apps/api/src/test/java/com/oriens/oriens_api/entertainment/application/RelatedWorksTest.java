package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.FakeCatalogProvider;
import com.oriens.oriens_api.entertainment.domain.ExternalRef;
import com.oriens.oriens_api.entertainment.domain.RelatedContent;
import com.oriens.oriens_api.entertainment.domain.Trailer;
import com.oriens.oriens_api.exception.WorkDomainException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RelatedWorksTest {
    private static final ExternalRef REF = new ExternalRef("fake-video", "movie:1");

    private final AtomicLong nanos = new AtomicLong();
    private final FakeCatalogProvider source = new FakeCatalogProvider("fake-video").withRelated("movie:1",
        new RelatedContent(List.of(), List.of(Trailer.onYouTube("Trailer", "abcdefghijk"))));
    private final RelatedWorks related = new RelatedWorks(null, null, null, null, null, nanos::get);

    @Test
    void anAnswerIsCachedFor24Hours() {
        assertThat(related.fetch(source, REF).trailers()).hasSize(1);
        nanos.addAndGet(Duration.ofHours(24).minusSeconds(1).toNanos());
        related.fetch(source, REF);
        assertThat(source.relatedCalls).hasValue(1);

        nanos.addAndGet(Duration.ofSeconds(2).toNanos());
        related.fetch(source, REF);
        assertThat(source.relatedCalls).hasValue(2);
    }

    @Test
    void aFailureIs503CalledOnceAndNeverCached() {
        source.failing(FakeCatalogProvider.down());
        assertThatThrownBy(() -> related.fetch(source, REF))
            .isInstanceOfSatisfying(WorkDomainException.class, e -> assertThat(e.getCode()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
        assertThat(source.relatedCalls).as("no retry loop").hasValue(1);

        source.failing(null);
        assertThat(related.fetch(source, REF).trailers()).hasSize(1);
    }
}
