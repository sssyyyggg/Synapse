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

}
