package com.ssafy.synapse.domain.graph.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * 개인 그래프 군집 정보를 담는 DTO
 */
@Schema(description = "그래프 클러스터 정보")
public record GraphClusterDto(

        @Schema(
                description = "군집 ID (DB 식별자)",
                example = "3"
        )
        Long clusterId,

        @Schema(
                description = "군집 인덱스 (그래프 시각화를 위한 번호)",
                example = "1"
        )
        Integer clusterIdx,

        @Schema(
                description = "해당 군집에 속한 노트 ID 목록",
                example = "[10, 11, 14, 18]"
        )
        @NotNull
        List<@NotNull Long> noteIds
) {
}