package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "user_private_threshold",
        uniqueConstraints = {
                @UniqueConstraint(columnNames = "user_id")
        }
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class UserPrivateThreshold {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_private_threshold_id")
    private Long id;

    // user당 1개 → OneToOne
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "threshold", nullable = false)
    private double threshold;

    @Column(name = "mean", nullable = false)
    private double mean;

    @Column(name = "std", nullable = false)
    private double std;

    @Column(name = "edge_count", nullable = false)
    private long edgeCount;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    // =========================
    // lifecycle
    // =========================

    @PrePersist
    @PreUpdate
    public void updateTimestamp() {
        this.updatedAt = LocalDateTime.now();
    }

    // =========================
    // business logic
    // =========================

    public void update(double threshold, double mean, double std, long edgeCount) {
        this.threshold = threshold;
        this.mean = mean;
        this.std = std;
        this.edgeCount = edgeCount;
    }
}