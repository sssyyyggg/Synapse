package com.ssafy.synapse.domain.user.controller;

import com.ssafy.synapse.domain.user.dto.PasswordChangeRequest;
import com.ssafy.synapse.domain.user.dto.UserResponse;
import com.ssafy.synapse.domain.user.dto.UserUpdateRequest;
import com.ssafy.synapse.domain.user.service.UserService;
import com.ssafy.synapse.global.util.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "User", description = "유저 정보 관리 API")
public class UserController {

    private final UserService userService;

    @GetMapping("/{userId}")
    @Operation(summary = "유저 정보 조회")
    public ResponseEntity<ApiResponse<UserResponse>> getUserInfo(@PathVariable Long userId) {
        UserResponse response = userService.getUserInfo(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{userId}")
    @Operation(summary = "유저 프로필 수정", description = "닉네임, 프로필 이미지 등 유저 정보를 수정합니다.")
    public ResponseEntity<ApiResponse<UserResponse>> updateUserInfo(
            @PathVariable Long userId,
            @Valid @RequestBody UserUpdateRequest request) {
        UserResponse response = userService.updateUserInfo(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{userId}/password")
    @Operation(summary = "비밀번호 변경")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @PathVariable Long userId,
            @Valid @RequestBody PasswordChangeRequest request) {
        userService.changePassword(userId, request);
        return ResponseEntity.ok(ApiResponse.success("비밀번호 변경 성공"));
    }
}
