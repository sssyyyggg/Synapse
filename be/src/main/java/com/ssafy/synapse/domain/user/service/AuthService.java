package com.ssafy.synapse.domain.user.service;

import com.ssafy.synapse.domain.user.dto.AuthTokens;
import com.ssafy.synapse.domain.user.dto.LoginRequest;
import com.ssafy.synapse.domain.user.dto.SignUpRequest;
import com.ssafy.synapse.domain.user.entity.RefreshToken;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.RefreshTokenRepository;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.enums.SocialType;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import com.ssafy.synapse.global.security.jwt.JwtProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;

    @Value("${jwt.refresh-token-validity-in-seconds}")
    private long refreshTokenValidityInSeconds; // 1209600 (14 days)

    @Transactional
    public void signUp(SignUpRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE); // 이메일 중복 제어
        }

        User user = User.builder()
                .email(request.email())
                .password(passwordEncoder.encode(request.password()))
                .nickname(request.nickname())
                .socialType(SocialType.NONE)
                .build();

        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public boolean checkEmailAvailability(String email) {
        return !userRepository.existsByEmail(email);
    }

    @Transactional
    public AuthTokens login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new BusinessException(ErrorCode.LOGIN_FAILED));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BusinessException(ErrorCode.LOGIN_FAILED);
        }

        // 1. 토큰 발급
        String accessToken = jwtProvider.createAccessToken(user.getUserId(), user.getEmail());
        String refreshTokenString = jwtProvider.createRefreshToken(user.getUserId());
        
        // 2. Refresh token DB 저장/갱신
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
        
        return new AuthTokens(accessToken, refreshTokenString, refreshTokenValidityInSeconds);
    }
    @Transactional
    public void logout(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        refreshTokenRepository.deleteByUser(user);
    }
}
