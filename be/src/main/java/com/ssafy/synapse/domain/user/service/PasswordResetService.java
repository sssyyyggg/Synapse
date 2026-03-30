package com.ssafy.synapse.domain.user.service;

import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PasswordResetService {

    private final UserRepository userRepository;
    private final RedisTemplate<String, Object> redisTemplate;
    private final PasswordEncoder passwordEncoder;
    private final MailService mailService;

    private static final String PREFIX = "password-reset:";
    private static final long EXPIRE_MINUTES = 10;

    // 1. 비밀번호 재설정 요청
    @Transactional
    public void requestReset(String email) {

        Optional<User> userOpt = userRepository.findByEmail(email);

        // 보안: 이메일 존재 여부 숨김
        if (userOpt.isEmpty()) {
            return;
        }

        User user = userOpt.get();

        String token = UUID.randomUUID().toString();

        String key = PREFIX + token; // redis 키

        redisTemplate.opsForValue().set(
                key,
                user.getUserId(),
                Duration.ofMinutes(EXPIRE_MINUTES)
        );

        mailService.sendResetMail(user.getEmail(), token);
    }

    // 2. 비밀번호 재설정
    @Transactional
    public void resetPassword(String token, String newPassword) {

        String key = PREFIX + token;

        Object value = redisTemplate.opsForValue().get(key);

        if (value == null) {
            throw new BusinessException(ErrorCode.INVALID_RESET_TOKEN);
        }

        Long userId = Long.valueOf(value.toString());

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        // 기존 비밀번호와 동일한지 체크
        if (passwordEncoder.matches(newPassword, user.getPassword())) {
            throw new BusinessException(ErrorCode.SAME_AS_OLD_PASSWORD);
        }

        // 비밀번호 변경
        user.updatePassword(passwordEncoder.encode(newPassword));


        // 1회 사용
        redisTemplate.delete(key);
    }
}
