package com.ssafy.synapse.domain.cluster.entity;

import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Builder // 추가
@AllArgsConstructor(access = AccessLevel.PRIVATE) // 추가 (Builder와 세트)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Clustering_Session")
public class ClusteringSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long sessionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @CreationTimestamp
    private LocalDateTime createdAt;

    private Boolean isActive; // 세션 활성 여부
}