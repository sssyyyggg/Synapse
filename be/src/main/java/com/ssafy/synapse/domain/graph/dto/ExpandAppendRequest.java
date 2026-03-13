package com.ssafy.synapse.domain.graph.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/**
 * 확장 기능 실행 후 선택된 노트를 내 워크스페이스로 퍼오는 요청 DTO
 * @param baseNoteId 확장 기능을 실행한 베이스 노트 ID
 * @param targetNoteIds 내 워크스페이스로 퍼올 노트 ID
 */
public record ExpandAppendRequest(
        @NotNull
        Long baseNoteId,

        @NotEmpty
        List<Long> targetNoteIds
) {
}
