package com.ssafy.synapse.domain.note.dto.request;

import com.ssafy.synapse.global.enums.Visibility;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;

@Getter
@Schema(description = "노트 수정 요청 DTO")
public class NoteUpdateRequest {

    @Schema(description = "노트 제목", example = "Spring Boot 핵심 정리")
    private String title;

    @Schema(description = "마크다운 본문", example = "### Spring Boot 특징")
    private String content;

    @Schema(description = "노트 공개 범위", example = "PUBLIC")
    private Visibility visibility;

}
