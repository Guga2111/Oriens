package com.oriens.oriens_api.entertainment.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

/**
 * One time the work is consumed. The progress columns are derived: only the recalculation from the cycle's records
 * writes them, in the same transaction as the record change.
 */
@Entity
@Table(name = "consumption_cycle")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ConsumptionCycle {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(name = "entry_id", nullable = false, updatable = false) private Long entryId;
    @Column(nullable = false, updatable = false) private int number;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 12) private ConsumptionStatus status;
    @Setter private LocalDate startedOn;
    @Setter private LocalDate finishedOn;
    @Setter private Integer rating;
    @Setter @Column(columnDefinition = "text") private String notes;
    @Setter @Column(length = 100) private String platform;
    @Setter @Enumerated(EnumType.STRING) @Column(length = 4) private CompletionType completionType;
    @Setter private Integer totalPages;
    @Column(nullable = false) private int watchedEpisodes;
    @Column(nullable = false) private int minutesPlayed;
    @Column(nullable = false) private int currentPage;
    @Column(nullable = false) private int pagesRead;
    @Column(nullable = false) private boolean watched;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public ConsumptionCycle(LibraryEntry entry, int number, LocalDate startedOn, Integer totalPages, Instant now) {
        this.userId = entry.getUserId();
        this.entryId = entry.getId();
        this.number = number;
        this.status = ConsumptionStatus.PLANNED;
        this.startedOn = startedOn;
        this.totalPages = totalPages;
        this.createdAt = now;
    }

    /** Moves to {@code to}: an ended state finishes on {@code on}, and only COMPLETED keeps a completion type. */
    public void moveTo(ConsumptionStatus to, CompletionType completion, LocalDate on) {
        status = to;
        finishedOn = to.ended() ? on : null;
        completionType = to == ConsumptionStatus.COMPLETED ? completion : null;
    }

    public void recalculated(RecordTotals totals) {
        watchedEpisodes = totals.regularEpisodes();
        minutesPlayed = totals.minutes();
        currentPage = totals.lastPage();
        pagesRead = totals.pagesRead();
        watched = totals.watched();
    }
}
