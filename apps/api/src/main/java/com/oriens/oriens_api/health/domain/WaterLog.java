package com.oriens.oriens_api.health.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.time.LocalDate;

/** One time that the person drank. It is added or removed, never changed, so it has no version. */
@Entity
@Immutable
@Table(name = "health_water_log")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WaterLog {
    public static final int MAX_ML = 5000;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(nullable = false) private LocalDate day;
    @Column(nullable = false) private int amountMl;
    @Column(nullable = false) private Instant createdAt;

    public WaterLog(Long userId, LocalDate day, int amountMl, Instant now) {
        this.userId = userId;
        this.day = day;
        this.amountMl = amountMl;
        this.createdAt = now;
    }
}
