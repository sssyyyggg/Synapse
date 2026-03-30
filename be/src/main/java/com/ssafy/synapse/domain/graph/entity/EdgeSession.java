package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Edge_Session")
public class EdgeSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long edgeSessionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @CreationTimestamp
    private LocalDateTime createdAt;

    private Boolean isActive; // 최신 그래프 세션인지 여부

    public static EdgeSession create(User user) {
        EdgeSession edgeSession = new EdgeSession();
        edgeSession.user = user;
        edgeSession.isActive = true;
        return edgeSession;
    }
}