package com.ssafy.synapse.domain.note.controller;

import com.ssafy.synapse.domain.note.dto.request.NoteCreateRequest;
import com.ssafy.synapse.domain.note.dto.request.NoteUpdateRequest;
import com.ssafy.synapse.domain.note.dto.request.NoteVisibilityRequest;
import com.ssafy.synapse.domain.note.dto.response.NoteResponse;
import com.ssafy.synapse.domain.note.service.NoteService;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import com.ssafy.synapse.global.util.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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
}
