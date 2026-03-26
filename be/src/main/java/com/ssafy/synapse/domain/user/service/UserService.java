package com.ssafy.synapse.domain.user.service;

import com.ssafy.synapse.domain.user.dto.PasswordChangeRequest;
import com.ssafy.synapse.domain.user.dto.UserResponse;
import com.ssafy.synapse.domain.user.dto.UserUpdateRequest;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.RefreshTokenRepository;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import com.ssafy.synapse.global.util.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;

    public UserResponse getUserInfo(Long userId) {
        validateUserAuthority(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateUserInfo(Long userId, UserUpdateRequest request) {
        validateUserAuthority(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        if (StringUtils.hasText(request.nickname())) {
            user.updateNickname(request.nickname());
        }
        if (request.profileImage() != null) {
            user.updateProfileImage(request.profileImage());
        }

        return UserResponse.from(user);
    }

    @Transactional
    public void changePassword(Long userId, PasswordChangeRequest request) {
        validateUserAuthority(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BusinessException(ErrorCode.WRONG_PASSWORD);
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BusinessException(ErrorCode.SAME_AS_OLD_PASSWORD);
        }

        user.updatePassword(passwordEncoder.encode(request.newPassword()));

    }

    @Transactional
    public void withdraw(Long userId) {
        validateUserAuthority(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        // 이미 탈퇴한 사용자인지 체크
        if (user.getDeletedAt() != null) {
            throw new BusinessException(ErrorCode.USER_NOT_FOUND);
        }

        // 1. 유저 정보 익명화 (Soft Delete)
        user.withdraw();

        // 2. Refresh Token 삭제 (즉시 로그아웃)
        refreshTokenRepository.deleteByUser(user);
    }

    private void validateUserAuthority(Long userId) {
        Long currentUserId = SecurityUtil.getCurrentUserId();
        if (!userId.equals(currentUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
    }
}
