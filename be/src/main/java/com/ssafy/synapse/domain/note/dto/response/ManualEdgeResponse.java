package com.ssafy.synapse.domain.note.dto.response;

/**
 * 노트 수동 연결 응답 DTO
 * @param manualEdgeId 수동 연결 
 * @param noteId1 연결 노트1 ID
 * @param noteId2 연결 노트2 ID
 * @param isConnected 연결 여부
 */
public record ManualEdgeResponse(
        Long manualEdgeId,
        Long noteId1,
        Long noteId2,
        Boolean isConnected
) {
}
