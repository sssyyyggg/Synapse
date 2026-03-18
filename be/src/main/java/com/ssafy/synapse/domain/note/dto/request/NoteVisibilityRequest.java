package com.ssafy.synapse.domain.note.dto.request;

import com.ssafy.synapse.global.enums.Visibility;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;

@Getter
@Schema(description = "노트 생성 요청 DTO")
public class NoteVisibilityRequest {

    @NotNull
    @Schema(description = "노트 공개 범위", example = "PRIVATE")
    private Visibility visibility;
}
