package com.ssafy.synapse.domain.user.controller;

import com.ssafy.synapse.domain.user.dto.AuthTokens;
import com.ssafy.synapse.domain.user.dto.LoginRequest;
import com.ssafy.synapse.domain.user.dto.SignUpRequest;
import com.ssafy.synapse.domain.user.dto.TokenResponse;
import com.ssafy.synapse.domain.user.service.AuthService;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import com.ssafy.synapse.global.util.ApiResponse;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Auth", description = "회원 인증 및 가입 관리 API")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/signup")
    @Operation(summary = "일반 이메일 회원가입")
    public ResponseEntity<ApiResponse<Void>> signUp(@Valid @RequestBody SignUpRequest request) {
        authService.signUp(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("회원가입 성공"));
    }

    @GetMapping("/check-email")
    public ResponseEntity<ApiResponse<Boolean>> checkEmail(@RequestParam String email) {
        // 형식 검증 실패 시 400 Bad Request 에러 반환
        if (email == null || email.trim().isEmpty() || !email.matches("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,64}$")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE);
        }
        
        boolean isAvailable = authService.checkEmailAvailability(email);
        return ResponseEntity.ok(ApiResponse.success(isAvailable));
    }

    @PostMapping("/login")
    @Operation(summary = "일반 로컬 로그인", description = "로그인 성공 시 AccessToken을 응답 바디로 반환하고 RefreshToken은 보안 쿠키(HttpOnly)에 저장합니다.")
    public ResponseEntity<ApiResponse<TokenResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse response) {
            
        AuthTokens tokens = authService.login(request);
        
        // Refresh Token Cookie (HttpOnly)
        Cookie cookie = new Cookie("refreshToken", tokens.refreshToken());
        cookie.setHttpOnly(true);
        cookie.setSecure(false); // 로컬 환경이므로 임시로 false (https 적용시 true로 변경)
        cookie.setPath("/");
        cookie.setMaxAge((int) tokens.refreshTokenValidityInSeconds());
        response.addCookie(cookie);
        
        return ResponseEntity.ok(ApiResponse.success(
            TokenResponse.builder().accessToken(tokens.accessToken()).build()
        ));
    }

    @PostMapping("/logout")
    @Operation(summary = "로그아웃", description = "보안 쿠키의 RefreshToken을 삭제하고 서버 데이터베이스에서도 토큰을 만료 처리합니다.")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            HttpServletResponse response) {
        
        if (customUserDetails != null) {
            authService.logout(customUserDetails.getUser().getUserId());
        }

        // 쿠키 삭제 (MaxAge = 0)
        Cookie cookie = new Cookie("refreshToken", null);
        cookie.setHttpOnly(true);
        cookie.setSecure(false);
        cookie.setPath("/");
        cookie.setMaxAge(0);
        response.addCookie(cookie);

        return ResponseEntity.ok(ApiResponse.success("로그아웃 성공"));
    }
}
