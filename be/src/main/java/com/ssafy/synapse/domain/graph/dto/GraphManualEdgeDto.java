package com.ssafy.synapse.domain.graph.dto;

public record GraphManualEdgeDto(
        Long manualEdgeId,
        Long sourceNoteId, // 노트1 ID
        Long targetNoteId // 노트2 ID
) {
}
