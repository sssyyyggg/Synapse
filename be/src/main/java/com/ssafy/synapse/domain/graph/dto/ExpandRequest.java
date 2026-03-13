package com.ssafy.synapse.domain.graph.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/**
 * 확장 기능 요청 DTO
 * @param baseNoteId 확장 기능 타겟 노트 ID
 * @param threshold 타 노트와의 유사도 계산 시 임계치
 */
public record ExpandRequest(

        @NotNull
        Long baseNoteId,

        @DecimalMin("0.0")
        @DecimalMax("1.0")
        Double threshold
) {
}
