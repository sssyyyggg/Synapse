
package com.ssafy.synapse.domain.graph.mapper;

import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.domain.graph.dto.ExpandNodeDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;

import java.util.List;

/**
 * FastAPI 계산 서버에서 넘겨 받은 DTO를 프론트로 전달하는 DTO로 변환
 */
public class ExpandMapper {

    private ExpandMapper() {
        // utility class
    }

    public static ExpandResponse toResponse(Long edgeSessionId, ExpandAiResponse aiResponse) {
        // 노드 정보 변환
        List<ExpandNodeDto> nodes = aiResponse.nodes().stream()
                .map(node -> new ExpandNodeDto(
                        node.noteId(),
                        node.title(),
                        null, // similarity (Service에서 계산/주입)
                        null, // authorId (Service에서 조회)
                        false // alreadyOwned (Service에서 계산)
                ))
                .toList();

        // 간선 정보 변환
        List<GraphEdgeDto> edges = aiResponse.edges().stream()
                .map(edge -> GraphEdgeDto.candidate(
                        edge.fromNoteId(),
                        edge.toNoteId(),
                        edge.similarity()
                ))
                .toList();

        return new ExpandResponse(
                edgeSessionId,
                nodes,
                edges
        );
    }
}
