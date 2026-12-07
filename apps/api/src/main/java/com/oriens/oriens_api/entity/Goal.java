package com.oriens.oriens_api.entity;

import com.oriens.oriens_api.entity.enums.ObjectiveStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "goals")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Goal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "completion_criteria", columnDefinition = "text")
    private String completionCriteria;

    @Column(length = 60)
    private String category;

    @Column(length = 40)
    private String icon;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ObjectiveStatus status = ObjectiveStatus.PENDING;

    @Column(nullable = false)
    private int position;

    @Version
    @Column(nullable = false)
    private long version;
}
