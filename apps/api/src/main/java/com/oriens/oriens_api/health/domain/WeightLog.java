package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** The weighing of one day. The day identifies it, so it never changes; the trend is calculated by WeightTrend. */
@Entity
@Table(name = "health_weight_log")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WeightLog {
    public static final int NOTE_MAX = 120;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false, updatable = false) private Long userId;
    @Column(nullable = false, updatable = false) private LocalDate weighedOn;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal weightKg;
    @Column(length = NOTE_MAX) private String note;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Version private long version;

    public WeightLog(Long userId, LocalDate weighedOn, BigDecimal weightKg, String note, Instant now) {
        this.userId = userId;
        this.weighedOn = weighedOn;
        this.createdAt = now;
        correct(weightKg, note);
    }

    public void correct(BigDecimal weightKg, String note) {
        this.weightKg = weightKg;
        this.note = note;
    }
}
