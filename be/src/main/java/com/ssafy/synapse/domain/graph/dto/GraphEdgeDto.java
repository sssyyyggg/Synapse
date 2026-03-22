package com.ssafy.synapse.domain.graph.dto;

import com.ssafy.synapse.domain.graph.entity.Edge;
import com.ssafy.synapse.global.enums.EdgeType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;

/**
 * 그래프 간선 정보를 담는 DTO
 */
@Schema(description = "그래프 간선 정보")
public record GraphEdgeDto(

        @Schema(
                description = "간선 ID",
                example = "10"
        )
        Long edgeId,

        @Schema(
                description = "출발 노드(노트) ID",
                example = "3",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        Long sourceNoteId,

        @Schema(
                description = "도착 노드(노트) ID",
                example = "7",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        Long targetNoteId,

        @Schema(
                description = "두 노트 간 유사도 (0 ~ 1)",
                example = "0.82"
        )
        @DecimalMin("0.0")
        @DecimalMax("1.0")
        Double similarity,

        @Schema(
                description = "간선 타입 (AUTO, MANUAL 등)",
                example = "AUTO"
        )
        EdgeType type
) {

    public static GraphEdgeDto auto(Edge edge) {
        return new GraphEdgeDto(
                edge.getEdgeId(),
                edge.getNote1Id(),
                edge.getNote2Id(),
                edge.getSimilarityScore(),
                EdgeType.AUTO
        );
    }

    public static GraphEdgeDto manual(Edge edge) {
        return new GraphEdgeDto(
                edge.getEdgeId(),
                edge.getNote1Id(),
                edge.getNote2Id(),
                null,
                EdgeType.MANUAL
        );
    }
    public static GraphEdgeDto candidate(Long sourceNoteId, Long targetNoteId, Double similarity) {
        return new GraphEdgeDto(
                null,
                sourceNoteId,
                targetNoteId,
                similarity,
                EdgeType.CANDIDATE
        );
    }
}