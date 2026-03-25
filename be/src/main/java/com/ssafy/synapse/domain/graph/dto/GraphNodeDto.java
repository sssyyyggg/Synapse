package com.ssafy.synapse.domain.graph.dto;

import com.ssafy.synapse.domain.note.entity.Note;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDateTime;

/**
 * 그래프 노드 정보를 담는 DTO
 */
@Schema(description = "그래프에 포함된 노드 정보")
public record GraphNodeDto(

        @Schema(
                description = "노트 ID",
                example = "15",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        Long noteId,

        @Schema(
                description = "노드 ID (프론트 통신용 Alias)",
                example = "15",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        Long nodeId,

        @Schema(
                description = "노트 제목",
                example = "Spring Boot 트랜잭션 정리",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        String title,

        @Schema(
                description = "노드가 속한 클러스터 ID",
                example = "3"
        )
        Long clusterId,

        @Schema(
                description = "클러스터의 코어 노드 여부",
                example = "true"
        )
        Boolean isCore,

        @Schema(
                description = "노트 카테고리 ID",
                example = "2"
        )
        Long categoryId,

        @Schema(
                description = "노트 생성 시간",
                example = "2026-03-16T14:22:30"
        )
        LocalDateTime createdAt

) {

    public static GraphNodeDto from(Note note, Long clusterId) {
        return new GraphNodeDto(
                note.getNoteId(),
                note.getNoteId(),
                note.getTitle(),
                clusterId,
                note.getIsCore(),
                note.getCategory() != null ? note.getCategory().getCategoryId() : -1L,
                note.getCreatedAt()
        );
    }
}