package com.ssafy.synapse.domain.graph.dto;

import com.ssafy.synapse.global.enums.EdgeType;

/**
 * 그래프의 간선 정보를 담는 DTO
 * @param edgeId 간선 ID
 * @param sourceNoteId 노트1 ID
 * @param targetNoteId 노트2 ID
 * @param similarity 두 노트 간 유사도
 * @param type 간선 타입 (자동, 수동, 기타)
 */
public record GraphEdgeDto(
        Long edgeId,
        Long sourceNoteId, // 노트1 ID
        Long targetNoteId, // 노트2 ID
        Double similarity, // 유사도
        EdgeType type
) {
}
