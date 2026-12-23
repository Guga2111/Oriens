package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;

/** A quote or excerpt the reader kept in one reading cycle: personal plain text, with the page when known. */
@Entity
@Table(name = "cycle_quote")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CycleQuote {
    public static final int TEXT_MAX = 2_000;
    public static final int PAGE_MAX = 100_000;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(name = "cycle_id", nullable = false, updatable = false) private Long cycleId;
    @Column(nullable = false, length = TEXT_MAX) private String text;
    private Integer page;
    @Column(nullable = false) private LocalDate quotedOn;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public CycleQuote(ConsumptionCycle cycle, String text, Integer page, LocalDate quotedOn, Instant now) {
        this.userId = cycle.getUserId();
        this.cycleId = cycle.getId();
        this.createdAt = now;
        rewrite(text, page, quotedOn);
    }

    public void rewrite(String text, Integer page, LocalDate quotedOn) {
        this.text = text;
        this.page = page;
        this.quotedOn = quotedOn;
    }
}
