package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Manual_Connect")
public class ManualConnect {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long manualConnectId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private Long note1Id;
    private Long note2Id;

    // 생성자
    private ManualConnect(User user, Long note1Id, Long note2Id) {
        this.user = user;
        this.note1Id = note1Id;
        this.note2Id = note2Id;
    }

    // 정적 팩토리 메서드
    public static ManualConnect of(User user, Long n1, Long n2) {
        return new ManualConnect(user, n1, n2);
    }
}
