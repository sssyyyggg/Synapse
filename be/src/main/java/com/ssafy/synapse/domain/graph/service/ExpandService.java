package com.ssafy.synapse.domain.graph.service;

import com.ssafy.synapse.ai.dto.ExpandAiRequest;
import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.ai.client.CalcClient;
import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.domain.graph.mapper.ExpandMapper;
import com.ssafy.synapse.domain.graph.repository.*;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.graph.entity.*;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class ExpandService {

    private static final double DEFAULT_THRESHOLD = 0.75;
    private static final int MAX_CANDIDATE_SIZE = 200;

    private final NoteRepository noteRepository;
    private final NoteClusterMappingRepository mappingRepository;
    private final EdgeSessionRepository edgeSessionRepository;
    private final EdgeRepository edgeRepository;
    private final GraphRepository graphRepository;
    private final CalcClient fastApiClient;

    public ExpandResponse expand(ExpandRequest request) {

        // 1. threshold 처리
        double threshold = request.threshold() != null
                ? request.threshold()
                : DEFAULT_THRESHOLD;

        // 2. base note 조회
        Note baseNote = noteRepository.findByNoteIdAndDeletedAtIsNull(request.baseNoteId())
                .orElseThrow(() -> new RuntimeException("Base note not found"));

        // 3. cluster 조회
        PrivateNoteClusterMapping mapping = mappingRepository.findByNoteId(baseNote.getNoteId())
                .orElseThrow(() -> new RuntimeException("Cluster mapping not found"));

        Long clusterId = mapping.getClusterId();

        // 4. cluster 내 후보 노트 조회
        List<Long> candidateNoteIds = mappingRepository.findByClusterId(clusterId).stream()
                .map(PrivateNoteClusterMapping::getNoteId)
                .filter(id -> !id.equals(baseNote.getNoteId()))
                .limit(MAX_CANDIDATE_SIZE)
                .toList();

        // 5. public 노트 필터링 (필수)
        List<Long> publicNoteIds = noteRepository.findPublicNoteIds(candidateNoteIds);

        if (publicNoteIds.isEmpty()) {
            throw new RuntimeException("No public notes found in cluster");
        }

        // 6. FastAPI 요청 (ID만 전달)
        ExpandAiRequest aiRequest = new ExpandAiRequest(
                baseNote.getNoteId(),
                publicNoteIds,
                threshold
        );

        ExpandAiResponse aiResponse = fastApiClient.expand(aiRequest);

        // 7. EdgeSession 생성
        EdgeSession edgeSession = EdgeSession.create(baseNote.getUserId());
        edgeSessionRepository.save(edgeSession);

        // 8. Edge 생성 (candidate)
        List<Edge> edges = aiResponse.edges().stream()
                .map(e -> Edge.create(
                        edgeSession.getEdgeSessionId(),
                        e.fromNoteId(),
                        e.toNoteId(),
                        e.similarity(),
                        false // candidate edge
                ))
                .toList();

        edgeRepository.saveAll(edges);

        // 9. Graph 생성
        Graph graph = Graph.create(
                baseNote.getUserId(),
                edgeSession.getEdgeSessionId(),
                baseNote.getNoteId(),
                threshold
        );

        graphRepository.save(graph);

        // 10. Response 변환
        return ExpandMapper.toResponse(edgeSession.getEdgeSessionId(), aiResponse);
    }
}