package com.ssafy.synapse.domain.note.dto.response;

import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.global.enums.Visibility;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@Schema(description = "노트 응답 DTO")
public class NoteResponse {

    @Schema(description = "노트 ID", example = "1")
    private Long noteId;

    @Schema(description = "노트 제목", example = "Spring Boot 정리")
    private String title;

    @Schema(description = "마크다운 본문")
    private String content;

    @Schema(description = "카테고리 이름", example = "Backend")
    private String category;

    @Schema(description = "공개 범위", example = "PRIVATE")
    private Visibility visibility;

    @Schema(description = "작성자 ID", example = "1")
    private Long authorId;

    @Schema(description = "작성자 닉네임", example = "싸피")
    private String authorNickname;

    @Schema(description = "생성 시간")
    private LocalDateTime createdAt;

    @Schema(description = "수정 시간")
    private LocalDateTime updatedAt;

    public static NoteResponse from(Note note) {
        return NoteResponse.builder()
                .noteId(note.getNoteId())
                .title(note.getTitle())
                .content(note.getContent())
                .category(
                        note.getCategory() != null
                                ? note.getCategory().getCategoryName()
                                : null
                )
                .visibility(note.getVisibility())
                .authorId(note.getUser() != null ? note.getUser().getUserId() : null)
                .authorNickname(note.getUser() != null ? note.getUser().getNickname() : null)
                .createdAt(note.getCreatedAt())
                .updatedAt(note.getUpdatedAt())
                .build();
    }
}