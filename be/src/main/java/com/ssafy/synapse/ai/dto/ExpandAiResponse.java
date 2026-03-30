package com.ssafy.synapse.ai.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

import java.util.List;

@Schema(description = "확장 그래프 계산 응답 DTO (FastAPI → Spring)")
public record ExpandAiResponse(

        @Schema(description = "계산된 노드 목록")
        @NotNull
        List<AiNode> nodes,

        @Schema(description = "계산된 간선 목록 (threshold 이상만 포함)")
        @NotNull
        List<AiEdge> edges,

        @Schema(description = "간선 연결 임계치 (threshold)")
        @NotNull
        Double threshold

) {

    @Schema(description = "AI 계산 노드 정보")
    public record AiNode(

            @Schema(
                    description = "노트 ID",
                    example = "15",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            Long noteId,

            @Schema(
                    description = "노트 제목",
                    example = "AI 추천 시스템",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            String title,

            @Schema(
                    description = "베이스 노트와의 유사도",
                    example = "0.65",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            Double similarity

    ) {}

    @Schema(description = "AI 계산 간선 정보")
    public record AiEdge(

            @Schema(
                    description = "출발 노트 ID",
                    example = "15",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            Long fromNoteId,

            @Schema(
                    description = "도착 노트 ID",
                    example = "21",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            Long toNoteId,

            @Schema(
                    description = "유사도 값",
                    example = "0.83",
                    requiredMode = Schema.RequiredMode.REQUIRED
            )
            @NotNull
            Double similarity

    ) {}
}