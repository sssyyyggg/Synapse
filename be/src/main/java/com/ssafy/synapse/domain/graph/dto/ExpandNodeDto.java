package com.ssafy.synapse.domain.graph.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;

/**
 * 확장 기능으로 추천된 노드 정보를 담는 DTO
 */
@Schema(description = "확장 기능으로 추천된 외부 노트 정보")
public record ExpandNodeDto(

        @Schema(
                description = "추천된 노트 ID",
                example = "42",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        Long noteId,

        @Schema(
                description = "노트 제목",
                example = "Transformer Architecture 정리",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        String title,

        @Schema(
                description = "기준 노트와의 유사도 (0 ~ 1)",
                example = "0.82"
        )
        @DecimalMin("0.0")
        @DecimalMax("1.0")
        Double similarity,

        @Schema(
                description = "노트 원본 작성자 ID",
                example = "7"
        )
        Long authorId,

        @Schema(
                description = "이미 내 그래프에 존재하는 노트인지 여부",
                example = "false"
        )
        Boolean alreadyOwned
) { }