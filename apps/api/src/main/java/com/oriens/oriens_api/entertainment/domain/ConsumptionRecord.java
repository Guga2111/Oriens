package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;

/** A dated event of a cycle; the factories fill exactly the fields the database CHECK allows for each type. */
@Entity
@Table(name = "consumption_record")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ConsumptionRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(name = "cycle_id", nullable = false, updatable = false) private Long cycleId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16, updatable = false) private RecordType type;
    @Column(nullable = false) private LocalDate occurredOn;
    private Integer season;
    private Integer episode;
    private Integer minutes;
    @Column(length = 100) private String platform;
    private Integer startPage;
    private Integer endPage;
    @Enumerated(EnumType.STRING) @Column(length = 12) private ConsumptionStatus fromStatus;
    @Enumerated(EnumType.STRING) @Column(length = 12) private ConsumptionStatus toStatus;
    private Integer rating;
    @Column(nullable = false, updatable = false) private Instant createdAt;

    private ConsumptionRecord(ConsumptionCycle cycle, RecordType type, LocalDate occurredOn, Instant now) {
        this.userId = cycle.getUserId();
        this.cycleId = cycle.getId();
        this.type = type;
        this.occurredOn = occurredOn;
        this.createdAt = now;
    }

    /** A correction from the Histórico: the record now happened on {@code on}. */
    public void redate(LocalDate on) {
        this.occurredOn = on;
    }

    public static ConsumptionRecord episode(ConsumptionCycle cycle, EpisodeRef ref, LocalDate on, Instant now) {
        ConsumptionRecord r = new ConsumptionRecord(cycle, RecordType.EPISODE, on, now);
        r.season = ref.season();
        r.episode = ref.episode();
        return r;
    }

    public static ConsumptionRecord gameSession(ConsumptionCycle cycle, int minutes, String platform, LocalDate on, Instant now) {
        ConsumptionRecord r = new ConsumptionRecord(cycle, RecordType.GAME_SESSION, on, now);
        r.minutes = minutes;
        r.platform = platform;
        return r;
    }

    public static ConsumptionRecord readingSession(ConsumptionCycle cycle, int startPage, int endPage, LocalDate on, Instant now) {
        ConsumptionRecord r = new ConsumptionRecord(cycle, RecordType.READING_SESSION, on, now);
        r.startPage = startPage;
        r.endPage = endPage;
        return r;
    }

    public static ConsumptionRecord watch(ConsumptionCycle cycle, LocalDate on, Instant now) {
        return new ConsumptionRecord(cycle, RecordType.WATCH, on, now);
    }

    public static ConsumptionRecord status(ConsumptionCycle cycle, ConsumptionStatus from, ConsumptionStatus to, LocalDate on, Instant now) {
        ConsumptionRecord r = new ConsumptionRecord(cycle, RecordType.STATUS, on, now);
        r.fromStatus = from;
        r.toStatus = to;
        return r;
    }

    public static ConsumptionRecord rating(ConsumptionCycle cycle, Integer rating, LocalDate on, Instant now) {
        ConsumptionRecord r = new ConsumptionRecord(cycle, RecordType.RATING, on, now);
        r.rating = rating;
        return r;
    }
}
