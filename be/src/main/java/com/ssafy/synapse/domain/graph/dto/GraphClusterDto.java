package com.ssafy.synapse.domain.graph.dto;

public record GraphClusterDto(
        Long edgeId,
        Long sourceNoteId, // 노트1 ID
        Long targetNoteId, // 노트2 ID
        Double similarityScore // 유사도
) {
}
