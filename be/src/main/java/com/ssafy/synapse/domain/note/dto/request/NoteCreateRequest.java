package com.ssafy.synapse.domain.note.dto.request;

import com.ssafy.synapse.global.enums.Visibility;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;

@Getter
@Schema(description = "노트 생성 요청 DTO")
public class NoteCreateRequest {

    @Schema(description = "카테고리 ID", example = "1")
    private Long categoryId;

    @NotBlank
    @Schema(description = "노트 제목", example = "Spring Boot 정리")
    private String title;

    @NotBlank
    @Schema(description = "마크다운 본문", example = "## Spring Boot란?")
    private String content;

    @NotNull
    @Schema(description = "노트 공개 범위", example = "PRIVATE")
    private Visibility visibility;

}
