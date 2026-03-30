package com.ssafy.synapse.domain.graph.dto.response;

import com.ssafy.synapse.domain.graph.dto.ExpandNodeDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * 그래프 확장 응답 DTO
 *
 * 특정 노드를 기준으로 추천된 노트들과
 * 그 사이의 연결 관계를 포함한 임시 그래프를 반환한다.
 */
@Schema(description = "그래프 확장 기능 응답 DTO")
public record ExpandResponse(

        @Schema(
                description = "확장을 수행한 기준 노트 ID",
                example = "15",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        @NotNull
        Long baseNoteId,

        @Schema(
                description = "추천된 노드 목록"
        )
        @NotNull
        List<ExpandNodeDto> nodes,

        @Schema(
                description = "추천 그래프의 간선 목록"
        )
        @NotNull
        List<GraphEdgeDto> edges

) {
}