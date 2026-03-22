package com.ssafy.synapse.domain.graph.service;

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
import com.ssafy.synapse.domain.graph.repository.EdgeSessionRepository;
import com.ssafy.synapse.domain.graph.repository.EdgeRepository;
import com.ssafy.synapse.domain.graph.repository.GraphRepository;
import com.ssafy.synapse.global.enums.EdgeType;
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

@Service
@RequiredArgsConstructor
@Transactional
public class ExpandService {

    private static final double CONNECT_THRESHOLD = 0.75; // 간선 연결 임계치
    private static final double APPEAR_THRESHOLD = 0.4; // 노드 등장 임계치

    private final NoteRepository noteRepository;
    private final NoteClusterMappingRepository mappingRepository;
    private final EdgeSessionRepository edgeSessionRepository;
    private final EdgeRepository edgeRepository;
    private final GraphRepository graphRepository;
    private final NoteService noteService;
    private final GraphService graphService;
    private final CalcClient fastApiClient;

    /**
     * 베이스 노트를 선택하여 다른 퍼블릭 노트들과의 연결로 확장하는 기능 (MVP 2)
     * @param request
     * @return
     */
    public ExpandResponse expand(ExpandRequest request) {

        // 1. threshold 처리
        double threshold = request.threshold() != null
                ? request.threshold()
                : APPEAR_THRESHOLD;

        // 2. base note 조회
        Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

        // 3. cluster 조회
        NoteClusterMapping mapping = mappingRepository.findByNoteId(baseNote.getNoteId())
                .orElseThrow(() -> new BusinessException(ErrorCode.CLUSTER_NOT_FOUND));

        Long clusterId = mapping.getCluster().getClusterId();

        // 4. cluster 내 후보 노트 조회 (같은 클러스터에 속한 노트)
        List<Long> candidateNoteIds = mappingRepository.findByClusterClusterId(clusterId).stream()
                .map(m -> m.getNote().getNoteId())
                .filter(id -> !id.equals(baseNote.getNoteId()))
                .toList();

        if (candidateNoteIds.isEmpty()) {
            throw new BusinessException(ErrorCode.EXPAND_NO_CANDIDATE_NOTES);
        }

        // 5. FastAPI 요청 DTO
        ExpandAiRequest aiRequest = new ExpandAiRequest(
                baseNote.getNoteId(),
                candidateNoteIds,
                threshold
        );

        // 6. FastAPI에 요청 보내기
        ExpandAiResponse aiResponse = fastApiClient.expand(aiRequest);

        // 7. EdgeSession 생성
        EdgeSession edgeSession = EdgeSession.create(baseNote.getUser());
        edgeSessionRepository.save(edgeSession);

        // 8. Edge 생성 (candidate)
        List<Edge> edges = aiResponse.edges().stream()
                .map(e -> Edge.create(
                        edgeSession,
                        e.fromNoteId(),
                        e.toNoteId(),
                        e.similarity(),
                        false // candidate edge
                ))
                .toList();

        edgeRepository.saveAll(edges);

        // 9. Graph 생성
        Graph graph = Graph.create(
                baseNote.getUser(),
                edgeSession,
                baseNote.getNoteId(),
                threshold
        );

        graphRepository.save(graph);

        // 10. Node 정보 추가 (authorId, alreadyOwned, similarity)

        // 노트 ID를 리스트로 변환
        List<Long> nodeIds = aiResponse.nodes().stream()
                .map(n -> n.noteId())
                .toList();

        // ID 리스트에 포함된 모든 노트들 조회
        List<Note> notes = noteRepository.findByNoteIdIn(nodeIds);

        // <ID : Note> 형태로 변환
        Map<Long, Note> noteMap = notes.stream()
                .collect(Collectors.toMap(Note::getNoteId, n -> n));

        // 등장 임계치(APPEAR_THRESHOLD)를 넘은 노트들에 필요한 정보를 추가하여 리스트에 저장
        List<ExpandNodeDto> nodes = aiResponse.nodes().stream()
                .filter(n -> n.similarity() >= APPEAR_THRESHOLD)
                .map(n -> {
                    Note note = noteMap.get(n.noteId());
                    Long authorId = note != null ? note.getUser().getUserId() : null;

                    return new ExpandNodeDto(
                            n.noteId(),
                            n.title(),
                            n.similarity(),
                            authorId
                    );
                })
                .toList();

        // 임시 그래프에 등장 노드들을 집합으로 저장 (Edge 적합성 판별을 위해)
        Set<Long> validNodeIds = nodes.stream()
                .map(ExpandNodeDto::noteId)
                .collect(Collectors.toSet());

        // 연결 임계치(CONNECT_THRESHOLD)를 넘고 등장하는 노드들 사이를 연결하는 간선만 필터링 후 리스트로 저장
        List<GraphEdgeDto> edgeDtos = aiResponse.edges().stream()
                .filter(e -> e.similarity() >= CONNECT_THRESHOLD)
                .filter(e -> validNodeIds.contains(e.fromNoteId())
                          && validNodeIds.contains(e.toNoteId()))
                .map(e -> GraphEdgeDto.candidate(
                        e.fromNoteId(),
                        e.toNoteId(),
                        e.similarity()
                ))
                .toList();

        return new ExpandResponse(
                edgeSession.getEdgeSessionId(),
                nodes,
                edgeDtos
        );
    }


    /**
     * 확장 기능(MVP 2) 이후 반들어진 임시 그래프에서 선택한 노트들을 내 워크스페이스로 퍼오기
     */
    @Transactional
    public void append(ExpandAppendRequest request) {

        // 1. base note 조회
        Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

        Long userId = baseNote.getUser().getUserId();

        // 2. target 노트 조회 (존재 검증용)
        List<Note> targetNotes = noteRepository.findByNoteIdIn(request.targetNoteIds());
        if (targetNotes.isEmpty()) {
            throw new BusinessException(ErrorCode.NOTE_NOT_FOUND);
        }

        // 3. 각 노트를 내 워크스페이스로 복사하고, baseNote와 수동 연결 생성
        for (Note target : targetNotes) {

            // 3-1. 노트 복사 (NoteService 사용)
            Long copiedNoteId = noteService.appendNote(
                    target.getNoteId(),
                    userId,
                    true // fromExpand
            ).getNoteId();

            // 3-2. baseNote <-> copiedNote 수동 연결 (GraphService 사용)
            graphService.connect(
                    userId,
                    new ManualEdgeRequest(baseNote.getNoteId(), copiedNoteId, ManualType.CONNECT)
            );
        }
    }
}