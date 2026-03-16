package com.ssafy.synapse.domain.graph.service;

import com.ssafy.synapse.domain.graph.dto.GraphClusterDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.GraphNodeDto;
import com.ssafy.synapse.domain.graph.dto.response.PersonalGraphResponse;
import com.ssafy.synapse.domain.graph.entity.*;
import com.ssafy.synapse.domain.graph.repository.*;
import com.ssafy.synapse.domain.cluster.repository.*;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.global.enums.EdgeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * 그래프 서비스
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GraphService {

    /** 자동 간선 유사도 임계치 */
    private static final double EDGE_THRESHOLD = 0.7;

    private final NoteRepository noteRepository;
    private final EdgeRepository edgeRepository;
    private final ManualEdgeRepository manualEdgeRepository;
    private final DisconnectEdgeRepository disconnectEdgeRepository;
    private final ClusterRepository clusterRepository;
    private final NoteClusterMappingRepository noteClusterMappingRepository;
    private final EdgeSessionRepository edgeSessionRepository;

    /**
     * 개인 그래프 조회
     */
    public PersonalGraphResponse getPersonalGraph(Long userId) {

        /** 1️⃣ 활성 EdgeSession 조회 */
        EdgeSession edgeSession = edgeSessionRepository
                .findActiveSession(userId)
                .orElseThrow(() -> new IllegalStateException("Active EdgeSession not found"));

        /** 2️⃣ 자동 간선 조회 */
        List<Edge> autoEdges = edgeRepository.findByEdgeSessionId(edgeSession.getEdgeSessionId());

        /** 3️⃣ 수동 간선 조회 */
        List<ManualEdge> manualEdges = manualEdgeRepository.findByUserId(userId);

        /** 4️⃣ 끊어진 간선 조회 */
        List<DisconnectEdge> disconnectEdges = disconnectEdgeRepository.findByUserId(userId);

        /** 5️⃣ edgeMap 생성 (중복 방지용) */
        Map<EdgeKey, GraphEdgeDto> edgeMap = new HashMap<>();

        /** 6️⃣ 자동 간선 추가 (threshold 적용) */
        for (Edge edge : autoEdges) {

            if (edge.getSimilarityScore() < EDGE_THRESHOLD) {
                continue;
            }

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.put(
                    key,
                    new GraphEdgeDto(
                            edge.getEdgeId(),
                            edge.getNote1Id(),
                            edge.getNote2Id(),
                            edge.getSimilarityScore(),
                            EdgeType.AUTO
                    )
            );
        }

        /** 7️⃣ 수동 간선 추가 (항상 포함) */
        for (ManualEdge edge : manualEdges) {

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.put(
                    key,
                    new GraphEdgeDto(
                            edge.getManualEdgeId(),
                            edge.getNote1Id(),
                            edge.getNote2Id(),
                            null,
                            EdgeType.MANUAL
                    )
            );
        }

        /** 8️⃣ 연결 끊기 적용 */
        for (DisconnectEdge edge : disconnectEdges) {

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.remove(key);
        }

        /** 9️⃣ 최종 간선 리스트 */
        List<GraphEdgeDto> edges = new ArrayList<>(edgeMap.values());

        /** 10️⃣ 노드 ID 수집 */
        Set<Long> noteIds = new HashSet<>();

        for (GraphEdgeDto edge : edges) {
            noteIds.add(edge.sourceNoteId());
            noteIds.add(edge.targetNoteId());
        }

        /** 11️⃣ 노트 조회 */
        List<Note> notes = noteRepository.findAllById(noteIds);

        /** 12️⃣ Node DTO 생성 */
        List<GraphNodeDto> nodes = new ArrayList<>();

        for (Note note : notes) {

            nodes.add(new GraphNodeDto(
                    note.getNoteId(),
                    note.getTitle(),
                    null,
                    note.getIsCore(),
                    note.getCategoryId(),
                    note.getCreatedAt()
            ));
        }

        /** 13️⃣ 클러스터 조회 */
        List<Cluster> clusters = clusterRepository.findAll();

        List<GraphClusterDto> clusterDtos = new ArrayList<>();

        for (Cluster cluster : clusters) {

            List<Long> clusterNoteIds = noteClusterMappingRepository
                    .findByClusterId(cluster.getClusterId())
                    .stream()
                    .map(mapping -> mapping.getNoteId())
                    .toList();

            clusterDtos.add(new GraphClusterDto(
                    cluster.getClusterId(),
                    cluster.getClusterIdx(),
                    clusterNoteIds
            ));
        }

        /** 14️⃣ 응답 반환 */
        return new PersonalGraphResponse(
                nodes,
                edges,
                clusterDtos
        );
    }

    /**
     * 간선 키 (순서 무시)
     */
    private static class EdgeKey {

        private final Long a;
        private final Long b;

        private EdgeKey(Long a, Long b) {
            this.a = a;
            this.b = b;
        }

        static EdgeKey of(Long n1, Long n2) {

            if (n1 < n2) {
                return new EdgeKey(n1, n2);
            }

            return new EdgeKey(n2, n1);
        }

        @Override
        public boolean equals(Object o) {

            if (this == o) return true;
            if (!(o instanceof EdgeKey key)) return false;

            return a.equals(key.a) && b.equals(key.b);
        }

        @Override
        public int hashCode() {
            return Objects.hash(a, b);
        }
    }
}