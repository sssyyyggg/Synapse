package com.ssafy.synapse.ai.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

@Schema(description = "확장 그래프 계산 요청 DTO (Spring → FastAPI)")
public record ExpandAiRequest(

        @Schema(
                description = "기준 노트 ID",
                example = "15",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        Long baseNoteId,

        @Schema(
                description = "유사도 계산 대상 후보 노트 ID 목록",
                example = "[10, 11, 12, 13]",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        @Size(min = 1, max = 500)
        List<@Positive Long> candidateNoteIds,

        @Schema(
                description = "유사도 임계값 (이 값 이상만 edge 생성)",
                example = "0.75",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        Double threshold

) {
}