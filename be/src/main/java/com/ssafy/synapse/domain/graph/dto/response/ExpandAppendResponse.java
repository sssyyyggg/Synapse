package com.ssafy.synapse.domain.graph.dto.response;

import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.GraphNodeDto;

import java.util.List;

/**
 * 확장 기능 실행 후 선택된 노트를 내 워크스페이스로 퍼온 이후 반환하는 응답 DTO
 * @param addedNodes 추가된 노트들의 리스트
 * @param addedEdges 추가된 간선들의 리스트
 */
public record ExpandAppendResponse(
        List<GraphNodeDto> addedNodes,
        List<GraphEdgeDto> addedEdges
) {
}
