package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Manual_Edge")
public class ManualEdge {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long manual_edge_id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private Long note1Id;
    private Long note2Id;

    private Boolean isManualConnected; // 사용자가 확정한 연결인지 여부
}
