package com.ssafy.synapse.domain.graph.dto;

import java.time.LocalDateTime;

/**
 * 그래프 노드의 정보를 담은 DTO
 * @param noteId 노트 ID
 * @param title 노트 제목
 * @param clusterId 군집 ID
 * @param isCore 군집의 코어 노드인지의 여부
 * @param categoryId 노트 카테고리
 * @param createdAt 노트 생성일자
 */
public record GraphNodeDto(
        Long noteId,
        String title,
        Long clusterId,
        Boolean isCore,
        Long categoryId,
        LocalDateTime createdAt
) {
}
