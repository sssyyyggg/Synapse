package com.ssafy.synapse.domain.note.dto.response;

import com.ssafy.synapse.domain.note.entity.Category;
import com.ssafy.synapse.domain.note.entity.Note;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor
@Schema(description = "카테고리별 노트 그룹 응답")
public class CategoryNoteGroupResponse {

    @Schema(description = "카테고리 ID", example = "1")
    private Long categoryId;

    @Schema(description = "카테고리 이름", example = "Backend")
    private String categoryName;

    @Schema(description = "해당 카테고리의 노트 목록")
    private List<NoteResponse> notes;

    public static CategoryNoteGroupResponse from(Category category, List<Note> notes) {

        return new CategoryNoteGroupResponse(
                category != null ? category.getCategoryId() : null,
                category != null ? category.getCategoryName() : "Uncategorized",
                notes.stream()
                        .map(NoteResponse::from)
                        .toList()
        );
    }
}
