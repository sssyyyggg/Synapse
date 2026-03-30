package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.global.enums.GraphType;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Graph")
public class Graph {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long graphId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edge_session_id", nullable = false)
    private EdgeSession edgeSession;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ClusteringSession clusteringSession;

    @Enumerated(EnumType.STRING)
    @Column(name = "graph_type")
    private GraphType graphType; // NONE, PRIVATE, BANG

    private Long noteId; // 특정 노트를 중심으로 한 그래프일 때 사용

    private Double threshold; // 연결선을 표시할 최소 유사도 기준 (예: 0.75)

    public static Graph create(User user, ClusteringSession session, EdgeSession edgeSession, Long noteId, Double threshold) {
        Graph graph = new Graph();

        graph.user = user;
        graph.clusteringSession = session;
        graph.edgeSession = edgeSession;

        graph.noteId = noteId;
        graph.threshold = threshold;

        graph.graphType = GraphType.EXPAND; // MVP2 확장 그래프

        return graph;
    }
}