package com.ssafy.synapse.domain.user.controller;

import com.ssafy.synapse.domain.user.dto.AuthTokens;
import com.ssafy.synapse.domain.user.dto.LoginRequest;
import com.ssafy.synapse.domain.user.dto.SignUpRequest;
import com.ssafy.synapse.domain.user.dto.TokenResponse;
import com.ssafy.synapse.domain.user.service.AuthService;
import com.ssafy.synapse.global.util.ApiResponse;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/signup")
    public ResponseEntity<ApiResponse<Void>> signUp(@Valid @RequestBody SignUpRequest request) {
        authService.signUp(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("회원가입 성공"));
    }

    @PostMapping("/login")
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
}
