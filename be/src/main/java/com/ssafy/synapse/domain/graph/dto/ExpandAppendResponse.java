package com.ssafy.synapse.domain.graph.dto;

public record ExpandAppendResponse(
        Long manualEdgeId,
        Long sourceNoteId,
        Long targetNoteId,
        Boolean connected
) {
}
