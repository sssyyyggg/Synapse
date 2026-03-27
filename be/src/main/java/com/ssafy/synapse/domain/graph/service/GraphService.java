package com.ssafy.synapse.domain.graph.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.GraphNodeDto;
import com.ssafy.synapse.domain.graph.dto.request.ManualEdgeRequest;
import com.ssafy.synapse.domain.graph.dto.response.PersonalGraphResponse;
import com.ssafy.synapse.domain.graph.entity.*;
import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import com.ssafy.synapse.domain.graph.repository.*;
import com.ssafy.synapse.domain.cluster.repository.ClusterRepository;
import com.ssafy.synapse.domain.cluster.repository.ClusteringSessionRepository;
import com.ssafy.synapse.domain.graph.repository.NoteClusterMappingRepository;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.global.enums.EdgeType;
import com.ssafy.synapse.global.exception.ErrorCode;
import com.ssafy.synapse.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.util.Pair;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GraphService {

    private final NoteRepository noteRepository;
    private final EdgeRepository edgeRepository;
    private final ManualConnectRepository manualConnectRepository;
    private final ManualDisconnectRepository manualDisconnectRepository;
    private final EdgeSessionRepository edgeSessionRepository;
    private final UserRepository userRepository;
    private final UserPrivateThresholdRepository userPrivateThresholdRepository;

    private final ClusteringSessionRepository clusteringSessionRepository;
    private final ClusterRepository clusterRepository;
    private final NoteClusterMappingRepository noteClusterMappingRepository;

    private final StringRedisTemplate stringRedisTemplate;
    private final ObjectMapper objectMapper;

    /**
     * 개인 그래프 조회
     */
    public PersonalGraphResponse getPersonalGraph(Long userId) {

        // 0. 캐시 조회 (방어 로직 추가)
        String rdsKey = "personal-graph:user:" + userId;

        try {
            String cachedJson = stringRedisTemplate.opsForValue().get(rdsKey);
            if (cachedJson != null) {
                return objectMapper.readValue(cachedJson, PersonalGraphResponse.class);
            }
        } catch (Exception e) {
            log.warn("Failed to read personal graph cache. key={}", rdsKey, e);
            stringRedisTemplate.delete(rdsKey);
        }

        // 1. 활성 EdgeSession 조회
        EdgeSession edgeSession = edgeSessionRepository
                .findActiveSession(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GRAPH_SESSION_NOT_FOUND));

        // 2. 자동 간선 조회
        List<Edge> autoEdges = edgeRepository.findByEdgeSessionEdgeSessionId(edgeSession.getEdgeSessionId());

        // 3. 수동 연결 조회
        List<ManualConnect> manualEdges = manualConnectRepository.findByUserUserId(userId);

        // 4. 연결 끊기 조회
        List<ManualDisconnect> disconnectEdges = manualDisconnectRepository.findByUserUserId(userId);

        // 5. 자동/수동/해제 간선에 포함된 노드 ID 수집
        Set<Long> noteIds = new HashSet<>();

        // 자동 간선
        for (Edge edge : autoEdges) {
            noteIds.add(edge.getNote1Id());
            noteIds.add(edge.getNote2Id());
        }

        // 수동 연결
        for (ManualConnect edge : manualEdges) {
            noteIds.add(edge.getNote1Id());
            noteIds.add(edge.getNote2Id());
        }

        // 수동 끊기
        for (ManualDisconnect edge : disconnectEdges) {
            noteIds.add(edge.getNote1Id());
            noteIds.add(edge.getNote2Id());
        }

        // 6. 노트 조회
        List<Note> notes = noteRepository.findByNoteIdInAndUserUserId(new ArrayList<>(noteIds), userId);

        // 7. soft delete 필터링 (deletedAt == null만 유지)
        List<Note> validNotes = notes.stream()
                .filter(note -> note.getDeletedAt() == null)
                .toList();

        // 8. 유효 noteId Set
        Set<Long> validNoteIds = new HashSet<>();
        for (Note note : validNotes) {
            validNoteIds.add(note.getNoteId());
        }

        // 9. 간선 중복 제거를 위한 Map 생성
        Map<EdgeKey, GraphEdgeDto> edgeMap = new HashMap<>();

        // 10. 자동 간선 추가 (threshold 이상만)
        Double EDGE_THRESHOLD = userPrivateThresholdRepository
                .findByUser_UserId(userId)
                .map(UserPrivateThreshold::getThreshold)
                .orElse(0.2); // 기본값

        for (Edge edge : autoEdges) {

            if (edge.getSimilarityScore() < EDGE_THRESHOLD) {
                continue;
            }

            if (!validNoteIds.contains(edge.getNote1Id()) || !validNoteIds.contains(edge.getNote2Id())) {
                continue;
            }

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.put(key, new GraphEdgeDto(
                    edge.getEdgeId(),
                    edge.getNote1Id(),
                    edge.getNote2Id(),
                    edge.getSimilarityScore(),
                    EdgeType.AUTO
            ));
        }

        // 11. 수동 연결 추가 (항상 포함, AUTO 덮어쓰기)
        for (ManualConnect edge : manualEdges) {

            if (!validNoteIds.contains(edge.getNote1Id()) || !validNoteIds.contains(edge.getNote2Id())) {
                continue;
            }

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.put(key, new GraphEdgeDto(
                    edge.getManualConnectId(),
                    edge.getNote1Id(),
                    edge.getNote2Id(),
                    null,
                    EdgeType.MANUAL
            ));
        }

        // 12. 연결 끊기 적용 (간선 제거)
        for (ManualDisconnect edge : disconnectEdges) {

            EdgeKey key = EdgeKey.of(edge.getNote1Id(), edge.getNote2Id());

            edgeMap.remove(key);
        }

        // 13. 최종 간선 리스트 생성
        List<GraphEdgeDto> edges = new ArrayList<>(edgeMap.values());

        // 14. 활성 클러스터 세션 조회
        ClusteringSession clusterSession = clusteringSessionRepository
                .findByUserUserIdAndIsActiveTrue(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_SESSION_NOT_FOUND));

        // 15. 클러스터 조회
        List<Cluster> clusters = clusterRepository
                .findBySessionSessionId(clusterSession.getSessionId());

        // 16. noteId -> clusterId 매핑 (N+1 개선)
        Map<Long, Long> noteToClusterMap = new HashMap<>();

        List<Long> clusterIds = clusters.stream()
                .map(Cluster::getClusterId)
                .toList();

        List<NoteClusterMapping> mappings = noteClusterMappingRepository
                .findByClusterClusterIdIn(clusterIds);

        for (NoteClusterMapping mapping : mappings) {
            Long noteId = mapping.getNote().getNoteId();

            if (!validNoteIds.contains(noteId)) continue;

            noteToClusterMap.put(noteId, mapping.getCluster().getClusterId());
        }

        // 17. Node DTO 생성
        List<GraphNodeDto> nodes = new ArrayList<>();

        for (Note note : validNotes) {

            nodes.add(new GraphNodeDto(
                    note.getNoteId(),
                    note.getTitle(),
                    noteToClusterMap.get(note.getNoteId()),
                    note.getIsCore(),
                    note.getCategory() != null ? note.getCategory().getCategoryId() : null,
                    note.getCreatedAt()
            ));
        }

        PersonalGraphResponse response = new PersonalGraphResponse(nodes, edges);

        // 18. 캐시 저장 및 반환 (쓰기 방어 추가)
        try {
            String responseJson = objectMapper.writeValueAsString(response);
            stringRedisTemplate.opsForValue().set(rdsKey, responseJson);
        } catch (Exception e) {
            log.warn("Failed to write personal graph cache. key={}", rdsKey, e);
        }


        return response;
    }

    /**
     * 수동 연결 생성
     */
    @Transactional(readOnly = false)
    public void connect(Long userId, ManualEdgeRequest request) {

        // 사용자 조회
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Long n1 = Math.min(request.noteId1(), request.noteId2());
        Long n2 = Math.max(request.noteId1(), request.noteId2());

        // 유효성 확인
        validateNotes(n1, n2, userId);

        // 기존 disconnect 제거
        manualDisconnectRepository
                .findByUserUserIdAndNote1IdAndNote2Id(userId, n1, n2)
                .ifPresent(manualDisconnectRepository::delete);

        // 이미 connect 존재하면 종료
        if (manualConnectRepository.findByUserUserIdAndNote1IdAndNote2Id(userId, n1, n2).isPresent()) {
            stringRedisTemplate.delete("personal-graph:user:" + userId);
            return;
        }

        // 수동 연결 생성
        ManualConnect edge = ManualConnect.of(user, n1, n2);

        manualConnectRepository.save(edge);

        stringRedisTemplate.delete("personal-graph:user:" + userId);
    }

    /**
     * 수동 연결 해제
     */
    @Transactional(readOnly = false)
    public void disconnect(Long userId, ManualEdgeRequest request) {

        // 사용자 조회
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Long n1 = Math.min(request.noteId1(), request.noteId2());
        Long n2 = Math.max(request.noteId1(), request.noteId2());

        // 유효성 확인
        validateNotes(n1, n2, userId);

        // 기존 connect 제거
        manualConnectRepository
                .findByUserUserIdAndNote1IdAndNote2Id(userId, n1, n2)
                .ifPresent(manualConnectRepository::delete);

        // 이미 disconnect 존재하면 종료
        if (manualDisconnectRepository.findByUserUserIdAndNote1IdAndNote2Id(userId, n1, n2).isPresent()) {
            stringRedisTemplate.delete("personal-graph:user:" + userId);
            return;
        }

        // 수동 disconnect 생성
        ManualDisconnect edge = ManualDisconnect.of(user, n1, n2);

        manualDisconnectRepository.save(edge);

        stringRedisTemplate.delete("personal-graph:user:" + userId);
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
            return (n1 < n2) ? new EdgeKey(n1, n2) : new EdgeKey(n2, n1);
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

    /**
     * 두 노트 유효성 검사 (서로 다른지, 존재하는지, 삭제되지 않았는지)
     */
    private void validateNotes(Long n1, Long n2, Long userId) {

        if (n1.equals(n2)) {
            throw new BusinessException(ErrorCode.SELF_CONNECTION_NOT_ALLOWED);
        }

        List<Note> notes = noteRepository.findByNoteIdInAndDeletedAtIsNull(List.of(n1, n2));

        if (notes.size() != 2) {
            throw new BusinessException(ErrorCode.NOTE_NOT_FOUND);
        }

        boolean hasForeignNote = notes.stream()
                .anyMatch(note -> !note.getUser().getUserId().equals(userId));

        if (hasForeignNote) {
            throw new BusinessException(ErrorCode.NOTE_FORBIDDEN);
        }
    }
}
