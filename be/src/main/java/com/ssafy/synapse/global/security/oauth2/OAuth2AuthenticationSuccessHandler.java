package com.ssafy.synapse.global.security.oauth2;

import com.ssafy.synapse.domain.user.entity.RefreshToken;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.RefreshTokenRepository;
import com.ssafy.synapse.global.security.jwt.JwtProvider;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.LocalDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2AuthenticationSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final JwtProvider jwtProvider;
    private final RefreshTokenRepository refreshTokenRepository;

    @Value("${jwt.refresh-token-validity-in-seconds}")
    private long refreshTokenValidityInSeconds;

    // 프론트엔드 리다이렉트 URL (설정파일에서 가져오도록 변경 가능)
    private static final String REDIRECT_URI = "http://localhost:3000/oauth2/redirect";

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response, Authentication authentication) throws IOException, ServletException {
        CustomUserDetails oAuth2User = (CustomUserDetails) authentication.getPrincipal();
        User user = oAuth2User.getUser();

        // 1. 토큰 생성
        String accessToken = jwtProvider.createAccessToken(user.getUserId(), user.getEmail());
        String refreshTokenString = jwtProvider.createRefreshToken(user.getUserId());

        // 2. Refresh Token DB 저장
        LocalDateTime expiresAt = LocalDateTime.now().plusSeconds(refreshTokenValidityInSeconds);
        RefreshToken refreshToken = refreshTokenRepository.findByUser(user)
                .map(rt -> {
                    rt.updateToken(refreshTokenString, expiresAt);
                    return rt;
                })
                .orElseGet(() -> RefreshToken.builder()
                        .user(user)
                        .token(refreshTokenString)
                        .expiresAt(expiresAt)
                        .build());
        refreshTokenRepository.save(refreshToken);

        // 3. Refresh Token 쿠키 설정
        Cookie cookie = new Cookie("refreshToken", refreshTokenString);
        cookie.setHttpOnly(true);
        cookie.setSecure(false); // 로컬 개발 환경용, 실제 배포시 true
        cookie.setPath("/");
        cookie.setMaxAge((int) refreshTokenValidityInSeconds);
        response.addCookie(cookie);

        // 4. Access Token 파라미터와 함께 프론트엔드로 리다이렉트
        String targetUrl = REDIRECT_URI + "?accessToken=" + accessToken;
        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }
}
