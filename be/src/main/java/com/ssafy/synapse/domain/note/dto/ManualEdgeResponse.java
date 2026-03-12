package com.ssafy.synapse.domain.note.dto;

public record ManualEdgeResponse(
        Long manualEdgeId,
        Long noteId1,
        Long noteId2,
        Boolean isConnected
) {
}
