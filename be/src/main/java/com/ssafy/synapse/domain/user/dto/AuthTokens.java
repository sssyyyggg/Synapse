package com.ssafy.synapse.domain.user.dto;

public record AuthTokens(
        String accessToken,
        String refreshToken,
        long refreshTokenValidityInSeconds
) {
}
