package com.ssafy.synapse.domain.graph.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * 확장 기능 실행 후 선택된 노트를
 * 내 워크스페이스로 복사하기 위한 요청 DTO
 */
@Schema(description = "확장 결과에서 선택된 노트를 내 그래프로 가져오는 요청 DTO")
public record ExpandAppendRequest(

        @Schema(
                description = "확장 기능을 실행한 기준 노트 ID",
                example = "10",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        Long baseNoteId,

        @Schema(
                description = "내 워크스페이스로 가져올 노트 ID 목록",
                example = "[21, 35, 41]",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotEmpty
        List<@NotNull Long> targetNoteIds

) {
}