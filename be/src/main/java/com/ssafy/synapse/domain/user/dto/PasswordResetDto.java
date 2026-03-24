package com.ssafy.synapse.domain.user.dto;

public record PasswordResetDto(
        String token,
        String newPassword
) {
}
