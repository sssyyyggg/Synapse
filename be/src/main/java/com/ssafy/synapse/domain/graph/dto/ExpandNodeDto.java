package com.ssafy.synapse.domain.graph.dto;

public record ExpandNodeDto(
        Long noteId,
        String title,
        Double similarity,
        Boolean isExpandedTarget // 확장되어 추천된 노트인지
) {
}
