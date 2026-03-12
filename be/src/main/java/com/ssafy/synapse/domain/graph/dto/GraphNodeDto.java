package com.ssafy.synapse.domain.graph.dto;

import java.time.LocalDateTime;

public record GraphNodeDto(
        Long noteId,
        String title,
        Long clusterId,
        Boolean isCore,
        Long categoryId,
        LocalDateTime createdAt
) {
}
