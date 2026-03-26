package com.ssafy.synapse.domain.graph.service;

import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import com.ssafy.synapse.domain.cluster.repository.ClusterRepository;
import com.ssafy.synapse.domain.cluster.repository.ClusteringSessionRepository;
import com.ssafy.synapse.domain.note.service.NoteService;
import com.ssafy.synapse.domain.graph.dto.request.ManualEdgeRequest;
import com.ssafy.synapse.ai.dto.ExpandAiRequest;
import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.domain.graph.dto.ExpandNodeDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.request.ExpandAppendRequest;
import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.ai.client.CalcClient;
import com.ssafy.synapse.domain.graph.repository.*;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.graph.entity.*;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.global.enums.ManualType;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class ExpandService {

        private final NoteRepository noteRepository;
        private final NoteClusterMappingRepository mappingRepository;
        private final EdgeSessionRepository edgeSessionRepository;
        private final ClusteringSessionRepository clusteringSessionRepository;
        private final EdgeRepository edgeRepository;
        private final GraphRepository graphRepository;
        private final ClusterRepository clusterRepository;
        private final NoteService noteService;
        private final GraphService graphService;
        private final CalcClient fastApiClient;

        public ExpandResponse expand(ExpandRequest request) {

                // 1. base note 조회
                Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

                // 2. cluster 조회
                ClusteringSession session = clusteringSessionRepository
                                .findTopByUserUserIdIsNullAndIsActiveTrueOrderByCreatedAtDesc()
                                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_SESSION_NOT_FOUND));

                List<Long> clusterIds = clusterRepository
                                .findBySessionSessionId(session.getSessionId()).stream()
                                .map(Cluster::getClusterId)
                                .toList();

                if (clusterIds.isEmpty()) {
                        throw new BusinessException(ErrorCode.CLUSTER_NOT_FOUND);
                }

                NoteClusterMapping targetMapping = mappingRepository
                                .findByNote_NoteId(baseNote.getNoteId()).stream()
                                .filter(m -> clusterIds.contains(m.getCluster().getClusterId()))
                                .findFirst()
                                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_NOT_FOUND));

                Long clusterId = targetMapping.getCluster().getClusterId();

                // 3. 해당 cluster에 속한 noteId 리스트 조회
                List<Long> candidateNoteIds = mappingRepository
                        .findByClusterClusterId(clusterId).stream()
                        .map(NoteClusterMapping::getNote)
                        .filter(note -> !note.getNoteId().equals(baseNote.getNoteId()))
                        .filter(note -> !note.getUser().getUserId().equals(baseNote.getUser().getUserId()))
                        .map(Note::getNoteId)
                        .toList();

                if (candidateNoteIds.isEmpty()) {
                        throw new BusinessException(ErrorCode.EXPAND_NO_CANDIDATE_NOTES);
                }

                // 4. FastAPI 요청
                ExpandAiRequest aiRequest = new ExpandAiRequest(baseNote.getNoteId(), candidateNoteIds);
                ExpandAiResponse aiResponse = fastApiClient.expand(aiRequest);
                Double CONNECT_THRESHOLD = aiResponse.threshold();

                // 💡 [Antigravity 핵심 보완] 새로운 세션을 만들기 전에 기존 세션을 모두 정리합니다.
                edgeSessionRepository.deactivateAllByUserId(baseNote.getUser().getUserId());

                // 6. EdgeSession 생성
                EdgeSession edgeSession = EdgeSession.create(baseNote.getUser());
                edgeSessionRepository.save(edgeSession);

                // 7. Edge 생성
                List<Edge> edges = aiResponse.edges().stream()
                                .map(e -> Edge.create(
                                                edgeSession,
                                                e.fromNoteId(),
                                                e.toNoteId(),
                                                e.similarity(),
                                                false))
                                .toList();
                edgeRepository.saveAll(edges);

                // 8. Graph 생성 (session 주입 확인!)
                Graph graph = Graph.create(
                                baseNote.getUser(),
                                session, // 👈 2-(1)에서 찾은 ClusteringSession (이게 빠지면 500에러 납니다)
                                edgeSession, // 👈 방금 만든 EdgeSession
                                baseNote.getNoteId(),
                                CONNECT_THRESHOLD);
                graphRepository.save(graph);

                // 9. Node 정보 추가 (NPE 방어 강화)
                List<Long> nodeIds = aiResponse.nodes().stream()
                                .map(n -> n.noteId())
                                .toList();

                List<Note> notes = noteRepository.findByNoteIdIn(nodeIds);
                Map<Long, Note> noteMap = notes.stream()
                                .collect(Collectors.toMap(Note::getNoteId, n -> n));

                List<ExpandNodeDto> nodes = aiResponse.nodes().stream()
                                .map(n -> {
                                        Note note = noteMap.get(n.noteId());
                                        Long authorId = (note != null && note.getUser() != null)
                                                        ? note.getUser().getUserId()
                                                        : null;

                                        return new ExpandNodeDto(
                                                        n.noteId(),
                                                        n.title(),
                                                        n.similarity(),
                                                        authorId);
                                })
                                .toList();

                Set<Long> validNodeIds = nodes.stream()
                                .map(ExpandNodeDto::noteId)
                                .collect(Collectors.toSet());

                List<GraphEdgeDto> edgeDtos = aiResponse.edges().stream()
                                .filter(e -> validNodeIds.contains(e.fromNoteId())
                                                && validNodeIds.contains(e.toNoteId()))
                                .map(e -> GraphEdgeDto.candidate(
                                                e.fromNoteId(),
                                                e.toNoteId(),
                                                e.similarity()))
                                .toList();

                return new ExpandResponse(baseNote.getNoteId(), nodes, edgeDtos);
        }

        @Transactional
        public void append(ExpandAppendRequest request) {
                Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

                Long userId = baseNote.getUser().getUserId();

                List<Note> targetNotes = noteRepository.findByNoteIdIn(request.targetNoteIds());
                if (targetNotes.isEmpty()) {
                        throw new BusinessException(ErrorCode.NOTE_NOT_FOUND);
                }

                for (Note target : targetNotes) {
                        Long copiedNoteId = noteService.appendNote(
                                        target.getNoteId(),
                                        userId,
                                        true).getNoteId();

                        graphService.connect(
                                        userId,
                                        new ManualEdgeRequest(baseNote.getNoteId(), copiedNoteId, ManualType.CONNECT));
                }
        }
}