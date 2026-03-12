package com.ssafy.synapse.domain.graph.dto;

public record ExpandEdgeDto(
        Long sourceNoteId,
        Long targetNoteId,
        Double similarityScore,
        Boolean isCandidate // 회색 추천 간선인지 (프론트용)
) {
}
