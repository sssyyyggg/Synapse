package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Manual_Disconnect")
public class ManualDisconnect {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long manualDisconnectId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private Long note1Id;
    private Long note2Id;

    private ManualDisconnect(User user, Long note1Id, Long note2Id) {
        this.user = user;
        this.note1Id = note1Id;
        this.note2Id = note2Id;
    }

    public static ManualDisconnect of(User user, Long n1, Long n2) {
        return new ManualDisconnect(user, n1, n2);
    }
}
