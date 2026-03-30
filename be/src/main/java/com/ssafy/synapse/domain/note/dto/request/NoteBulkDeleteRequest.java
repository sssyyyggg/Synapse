package com.ssafy.synapse.domain.note.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "노트 다중 삭제 요청 DTO")
public record NoteBulkDeleteRequest(

        @Schema(description = "삭제할 노트 ID 리스트", example = "[1, 2, 3]")
        List<Long> noteIds
) {
}
