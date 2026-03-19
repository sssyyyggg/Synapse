package com.ssafy.synapse.domain.graph.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/**
 * 그래프 확장 요청 DTO
 *
 * 특정 노트를 기준으로 유사한 노트를 탐색하여
 * 임시 확장 그래프를 생성한다.
 */
@Schema(description = "그래프 확장 요청 DTO")
public record ExpandRequest(

        @Schema(
                description = "확장을 수행할 기준 노트 ID",
                example = "15",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        Long baseNoteId,

        @Schema(
                description = "유사도 필터 임계값 (0~1 사이 값). null일 경우 서버 기본값 사용",
                example = "0.75",
                nullable = true
        )
        @DecimalMin("0.0")
        @DecimalMax("1.0")
        Double threshold
) {
}