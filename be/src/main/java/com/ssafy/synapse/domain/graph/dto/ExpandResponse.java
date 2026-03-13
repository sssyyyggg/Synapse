package com.ssafy.synapse.domain.graph.dto;

import java.util.List;

/**
 * 확장 기능 응답 DTO. 확장 기능 실행 후 임시 그래프를 구성함.
 * @param baseNoteId 타겟 노트 ID
 * @param nodes 추천된 노트 리스트
 * @param edges 추천 그래프를 이루는 간선 리스트
 */
public record ExpandResponse(
        Long baseNoteId,
        List<ExpandNodeDto> nodes,
        List<GraphEdgeDto> edges
) {
}
