package com.ssafy.synapse.domain.graph.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Edge")
public class Edge {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long edgeId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edge_session_id", nullable = false)
    private EdgeSession edgeSession;

    private Long note1Id;
    private Long note2Id;

    private Double similarityScore; // 계산된 코사인 유사도 값
    private Boolean isAutoConnected; // 시스템에 의한 자동 생성 여부

    public static Edge create(EdgeSession edgeSession, Long note1Id, Long note2Id, Double similarityScore, Boolean isAutoConnected) {
        Edge edge = new Edge();
        edge.edgeSession = edgeSession;
        edge.note1Id = note1Id;
        edge.note2Id = note2Id;
        edge.similarityScore = similarityScore;
        edge.isAutoConnected = isAutoConnected;
        return edge;
    }
}