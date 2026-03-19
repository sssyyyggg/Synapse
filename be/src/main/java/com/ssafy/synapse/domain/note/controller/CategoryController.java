package com.ssafy.synapse.domain.note.controller;

import com.ssafy.synapse.domain.note.dto.request.CategoryRequest;
import com.ssafy.synapse.domain.note.dto.response.CategoryNoteResponse;
import com.ssafy.synapse.domain.note.dto.response.CategoryResponse;
import com.ssafy.synapse.domain.note.service.CategoryService;
import com.ssafy.synapse.global.util.ApiResponse;
import com.ssafy.synapse.global.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
@Tag(name = "Category Controller", description = "카테고리(폴더) 관리 API")
public class CategoryController {

    private final CategoryService categoryService;

    @GetMapping
    @Operation(summary = "내 카테고리 전체 조회 (목록형)")
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> getCategories() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CategoryResponse> responses = categoryService.getCategories(userId);
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @GetMapping("/notes")
    @Operation(summary = "카테고리별 노트 조회 (사이드바 계층형)", description = "카테고리별로 묶인 노트 목록을 조회합니다.")
    public ResponseEntity<ApiResponse<List<CategoryNoteResponse>>> getCategoryNotes() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CategoryNoteResponse> responses = categoryService.getCategoryNotes(userId);
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @PostMapping
    @Operation(summary = "카테고리(폴더) 생성")
    public ResponseEntity<ApiResponse<CategoryResponse>> createCategory(
            @Valid @RequestBody CategoryRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        CategoryResponse response = categoryService.createCategory(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PatchMapping("/{categoryId}")
    @Operation(summary = "카테고리(폴더) 이름 수정")
    public ResponseEntity<ApiResponse<CategoryResponse>> updateCategory(
            @PathVariable Long categoryId,
            @Valid @RequestBody CategoryRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        CategoryResponse response = categoryService.updateCategory(categoryId, userId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{categoryId}")
    @Operation(summary = "카테고리(폴더) 삭제", description = "폴더를 삭제합니다. 속해있던 노트는 미분류 상태가 됩니다.")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(@PathVariable Long categoryId) {
        Long userId = SecurityUtil.getCurrentUserId();
        categoryService.deleteCategory(categoryId, userId);
        return ResponseEntity.ok(ApiResponse.success("카테고리가 삭제되었습니다."));
    }
}
