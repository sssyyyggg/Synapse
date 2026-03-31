package com.ssafy.synapse.domain.graph.service;

import com.ssafy.synapse.ai.client.CalcClient;
import com.ssafy.synapse.ai.dto.ExpandAiRequest;
import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import com.ssafy.synapse.domain.cluster.repository.ClusterRepository;
import com.ssafy.synapse.domain.cluster.repository.ClusteringSessionRepository;
import com.ssafy.synapse.domain.graph.dto.ExpandNodeDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.request.ExpandAppendRequest;
import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
import com.ssafy.synapse.domain.graph.dto.request.ManualEdgeRequest;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.domain.graph.repository.NoteClusterMappingRepository;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.domain.note.service.NoteService;
import com.ssafy.synapse.global.enums.ManualType;
import com.ssafy.synapse.global.enums.Visibility;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class ExpandService {

    private final NoteRepository noteRepository;
    private final NoteClusterMappingRepository mappingRepository;
    private final ClusteringSessionRepository clusteringSessionRepository;
    private final ClusterRepository clusterRepository;
    private final NoteService noteService;
    private final GraphService graphService;
    private final CalcClient fastApiClient;


    /**
     * 확장 기능 (MVP 2)
     * @param request
     * @return
     */
    public ExpandResponse expand(ExpandRequest request) {

        // base note 조회
        Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

        // base note의 클러스터링 세션 찾기
        ClusteringSession session = clusteringSessionRepository
                .findTopByUserUserIdIsNullAndIsActiveTrueOrderByCreatedAtDesc()
                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_SESSION_NOT_FOUND));

        // 클러스터 아이디 목록 찾기
        List<Long> clusterIds = clusterRepository
                .findBySessionSessionId(session.getSessionId()).stream()
                .map(Cluster::getClusterId)
                .toList();

        // 클러스터가 없다면 에러 던지기
        if (clusterIds.isEmpty()) {
            throw new BusinessException(ErrorCode.CLUSTER_NOT_FOUND);
        }

        // 타겟 클러스터 아이디 찾기 (조건: 해당 클러스터링 세션에 포함 + 해당 노트와 매핑 기록 존재)
        Long clusterId = mappingRepository
                .findByNote_NoteId(baseNote.getNoteId()).stream()
                .filter(mapping -> clusterIds.contains(mapping.getCluster().getClusterId()))
                .map(mapping -> mapping.getCluster().getClusterId())
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_NOT_FOUND));

        // 유사도 계산할 후보 노트 ID 리스트 (조건: PUBLIC이면서, 삭제되지 않았고, 베이스 노트가 아니면서 요청한 유저의 노트가 아니어야 함)
        List<Long> candidateNoteIds = mappingRepository
                .findByClusterClusterId(clusterId).stream()
                .map(mapping -> mapping.getNote())
                .filter(note -> note.getDeletedAt() == null)
                .filter(note -> Visibility.PUBLIC.equals(note.getVisibility()))
                .filter(note -> !note.getNoteId().equals(baseNote.getNoteId()))
                .filter(note -> !note.getUser().getUserId().equals(baseNote.getUser().getUserId()))
                .map(Note::getNoteId)
                .toList();

        // 만약 후보 노트가 없다면 에러 던지기
        if (candidateNoteIds.isEmpty()) {
            throw new BusinessException(ErrorCode.EXPAND_NO_CANDIDATE_NOTES);
        }

        // Fast API로 요청 & 응답 받기
        ExpandAiRequest aiRequest = new ExpandAiRequest(baseNote.getNoteId(), candidateNoteIds);
        ExpandAiResponse aiResponse = fastApiClient.expand(aiRequest);

        // 확장 기능에서 보여줄 노트ID 리스트로 저장
        List<Long> nodeIds = aiResponse.nodes().stream()
                .map(node -> node.noteId())
                .toList();

        // 노트ID 리스트를 노트 맵으로 변환 <ID: note> (삭제되지 않은 것만)
        List<Note> notes = noteRepository.findByNoteIdInAndDeletedAtIsNull(nodeIds);
        Map<Long, Note> noteMap = notes.stream()
                .collect(Collectors.toMap(Note::getNoteId, note -> note));

        // 임시 노트 정보를 반환할 DTO로 고도화
        List<ExpandNodeDto> nodes = aiResponse.nodes().stream()
                .collect(Collectors.toMap(
                        node -> node.noteId(),   // key
                        node -> {
                            Note note = noteMap.get(node.noteId());
                            Long authorId = (note != null && note.getUser() != null)
                                    ? note.getUser().getUserId()
                                    : null;

                            return new ExpandNodeDto(
                                    node.noteId(),
                                    node.title(),
                                    node.similarity(),
                                    authorId
                            );
                        },
                        (existing, replacement) -> existing // 중복 시 유지 전략
                ))
                .values()
                .stream()
                .toList();

        // 임시 노트 ID set으로 전환
        Set<Long> validNodeIds = nodes.stream()
                .map(ExpandNodeDto::noteId)
                .collect(Collectors.toSet());

        // 프론트로 반환할 노트들과만 연결된 edge 리스트 생성
        List<GraphEdgeDto> edgeDtos = aiResponse.edges().stream()
                .filter(edge -> validNodeIds.contains(edge.fromNoteId())
                        && validNodeIds.contains(edge.toNoteId()))
                .map(edge -> GraphEdgeDto.candidate(
                        edge.fromNoteId(),
                        edge.toNoteId(),
                        edge.similarity()))
                .toList();

        return new ExpandResponse(baseNote.getNoteId(), nodes, edgeDtos);
    }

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
