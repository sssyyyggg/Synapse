package com.ssafy.synapse.domain.note.controller;

import com.ssafy.synapse.domain.note.dto.request.*;
import com.ssafy.synapse.domain.note.dto.response.CategoryNoteGroupResponse;
import com.ssafy.synapse.domain.note.dto.response.NoteResponse;
import com.ssafy.synapse.domain.note.service.NoteService;
import com.ssafy.synapse.global.enums.NoteSearchType;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import com.ssafy.synapse.global.util.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/notes")
@Tag(name = "Note", description = "노트 관리 API")
public class NoteController {

    private final NoteService noteService;

    @PostMapping
    @Operation(
            summary = "노트 생성",
            description = "새로운 노트를 생성합니다."
    )
    public ApiResponse<NoteResponse> createNote(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody NoteCreateRequest request
    ) {
        return ApiResponse.success(noteService.createNote(userDetails.getUser().getUserId(), request));
    }

    @GetMapping("/{noteId}")
    @Operation(
            summary = "노트 조회",
            description = "노트 ID를 통해 특정 노트를 조회합니다."
    )
    public ApiResponse<NoteResponse> getNote(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long noteId
    ) {
        return ApiResponse.success(noteService.getNote(noteId, userDetails.getUser().getUserId()));
    }

    @PatchMapping("/{noteId}")
    @Operation(
            summary = "노트 수정",
            description = "노트 내용을 수정합니다."
    )
    public ApiResponse<NoteResponse> updateNote(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long noteId,
            @Valid @RequestBody NoteUpdateRequest request
    ) {
        return ApiResponse.success(noteService.updateNote(noteId, userDetails.getUser().getUserId(), request));
    }

    @DeleteMapping("/{noteId}")
    @Operation(
            summary = "노트 삭제",
            description = "노트를 Soft Delete 합니다."
    )
    public ApiResponse<Void> deleteNote(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long noteId
    ) {
        noteService.deleteNote(noteId, userDetails.getUser().getUserId());
        return ApiResponse.success("노트 삭제 완료");
    }

    @PatchMapping("/{noteId}/visibility")
    @Operation(
            summary = "노트 공개 범위 변경",
            description = "노트 공개 범위 상태를 변경합니다."
    )
    public ApiResponse<NoteResponse> updateVisibility(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long noteId,
            @Valid @RequestBody NoteVisibilityRequest request
    ) {
        return ApiResponse.success(noteService.updateVisibility(noteId, userDetails.getUser().getUserId(), request));
    }

    @GetMapping("/personal")
    @Operation(
            summary = "개인 노트 조회 및 검색",
            description = "로그인한 사용자의 전체 노트를 조회하며, keyword를 통해 제목과 내용을 기준으로 검색할 수 있습니다. 결과는 카테고리별로 그룹화되어 반환됩니다."
    )
    public ApiResponse<List<CategoryNoteGroupResponse>> getPersonalNotes(
            @AuthenticationPrincipal CustomUserDetails userDetails,

            @Parameter(
                    description = "검색 키워드",
                    example = "Spring"
            )
            @RequestParam(required = false) String keyword,

            @Parameter(
                    description = "검색 타입 (TITLE, CONTENT, TITLE_CONTENT, CATEGORY, AUTHOR)",
                    example = "TITLE_CONTENT"
            )
            @RequestParam(required = false) NoteSearchType type
    ) {
        return ApiResponse.success(
                noteService.getPersonalNotes(
                        userDetails.getUser().getUserId(),
                        keyword,
                        type != null ? type : NoteSearchType.TITLE_CONTENT
                )
        );
    }

    @GetMapping("/public")
    @Operation(
            summary = "공개 노트 탐색",
            description = "공개된 노트를 검색하고 페이지 단위로 조회합니다."
    )
    public ApiResponse<Page<NoteResponse>> getPublicNotes(

            @Parameter(description = "검색 키워드", example = "Spring")
            @RequestParam(required = false) String keyword,

            @Parameter(
                    description = "검색 타입 (기본값: TITLE_CONTENT)",
                    example = "TITLE_CONTENT"
            )
            @RequestParam(required = false) NoteSearchType type,

            @Parameter(description = "페이지 번호 (0부터 시작)", example = "0")
            @RequestParam(defaultValue = "0") int page,

            @Parameter(description = "페이지 크기", example = "10")
            @RequestParam(defaultValue = "10") int size
    ) {
        return ApiResponse.success(
                noteService.getPublicNotes(
                        keyword,
                        type != null ? type : NoteSearchType.TITLE_CONTENT,
                        page,
                        size
                )
        );
    }

    @PostMapping("/public/append")
    @Operation(
            summary = "노트 퍼오기",
            description = "공개 노트를 내 노트로 복제합니다."
    )
    public ApiResponse<NoteResponse> appendNote(
            @AuthenticationPrincipal CustomUserDetails userDetails,

            @Parameter(description = "복제할 원본 노트 ID", example = "1")
            @RequestParam Long noteId,

            @Parameter(description = "BANG! 기능에서 복제했는지 여부", example = "false")
            @RequestParam(required = false, defaultValue = "false") boolean fromExpand
    ) {
        return ApiResponse.success(
                noteService.appendNote(
                        noteId,
                        userDetails.getUser().getUserId(),
                        fromExpand
                )
        );
    }

    @DeleteMapping
    @Operation(
            summary = "노트 다중 삭제",
            description = "선택된 여러 노트를 Soft Delete 합니다."
    )
    public ApiResponse<Void> deleteNotes(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody NoteBulkDeleteRequest request
    ) {
        noteService.deleteNotes(
                request.noteIds(),
                userDetails.getUser().getUserId()
        );
        return ApiResponse.success("노트 다중 삭제 완료");
    }

    @PatchMapping("/{noteId}/category")
    @Operation(
            summary = "노트 카테고리 이동",
            description = "노트의 카테고리를 변경합니다."
    )
    public ApiResponse<NoteResponse> updateNoteCategory(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long noteId,
            @RequestBody UpdateNoteCategoryRequest request
    ) {
        return ApiResponse.success(noteService.updateCategory(noteId, request.getCategoryId(), userDetails.getUser().getUserId()));
    }
}
