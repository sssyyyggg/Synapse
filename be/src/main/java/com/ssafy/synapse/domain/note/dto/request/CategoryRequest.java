package com.ssafy.synapse.domain.note.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "카테고리 생성 및 수정 요청 DTO")
public class CategoryRequest {

    @NotBlank(message = "카테고리명은 필수입니다.")
    @Size(max = 20, message = "카테고리명은 20자 이하여야 합니다.")
    @Schema(description = "카테고리 이름", example = "Backend Study")
    private String categoryName;

    public CategoryRequest(String categoryName) {
        this.categoryName = categoryName;
    }
}
