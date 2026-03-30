package com.ssafy.synapse.domain.note.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
@Schema(description = "카테고리별 노트 계층형 응답 DTO")
public class CategoryNoteResponse {

    @Schema(description = "카테고리 ID (미분류 시 null)", example = "1")
    private Long categoryId;

    @Schema(description = "카테고리 이름 (폴더명)", example = "Backend Study")
    private String categoryName;

    @Schema(description = "해당 카테고리에 속한 노트 목록")
    private List<NoteResponse> notes;

    public static CategoryNoteResponse of(Long categoryId, String categoryName, List<NoteResponse> notes) {
        return CategoryNoteResponse.builder()
                .categoryId(categoryId)
                .categoryName(categoryName)
                .notes(notes)
                .build();
    }
}
