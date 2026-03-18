package com.ssafy.synapse.domain.graph.dto.request;

import com.ssafy.synapse.global.enums.ManualType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/**
 * 수동 연결/해제 요청 DTO
 */
@Schema(description = "수동 간선 연결/해제 요청 DTO")
public record ManualEdgeRequest(

        @Schema(description = "노트 ID 1", example = "10", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull
        Long noteId1,

        @Schema(description = "노트 ID 2", example = "15", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull
        Long noteId2,

        @Schema(description = "연결/끊기 여부", example = "CONNECT", requiredMode = Schema.RequiredMode.REQUIRED)
        ManualType type
) {
}