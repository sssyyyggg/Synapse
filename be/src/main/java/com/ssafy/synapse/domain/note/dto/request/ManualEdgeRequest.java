package com.ssafy.synapse.domain.note.dto.request;

import jakarta.validation.constraints.NotNull;

/**
 * 두 노트를 수동 연결하는 요청 DTO
 * @param noteId1 연결할 노트1 ID
 * @param noteId2 연결할 노트2 ID
 */
public record ManualEdgeRequest(

        @NotNull
        Long noteId1,

        @NotNull
        Long noteId2
) {
}
